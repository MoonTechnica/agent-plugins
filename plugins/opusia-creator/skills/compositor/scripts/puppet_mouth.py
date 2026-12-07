r"""声の解析が無い口を、パペットの口の束のキーにする (compositor). 標準ライブラリだけ.

パペットの口は、台詞のテイクを `analyze_speech_take` で解析すれば
`speaks` だけで動く (references/puppet-scene.md §3)。**解析できない声**
—— 歌 (曲の地図の歌詞の行)・持ち込みの台詞やナレーション (文字起こし
だけ) —— の口は、ここで時刻を出してレイヤーの `keys.switch.<口の束>` に
書く。まばたきはパペットが自分でする (`blink`) ので出さない。

  python3 puppet_mouth.py --start 12.0 --duration 8 \
      [--map map.json | --transcript transcript.json] \
      [--speaker aoi=speaker_0 --speaker ren=speaker_1] [--singer A] \
      [--open open --closed closed] [--fps 30] [--json]

- `--start` / `--duration` は**パペットのレイヤーの出** (曲・本編の絶対秒) と長さ。
  出力はレイヤーの出からの相対 = `keys` の `t` にそのまま書ける
- `--map` は曲の地図 (`get_document` の audio_map.v2)。`lyric_lines[]` の行の間だけ
  口が動く (口は `--singer` の名前。既定 A)
- `--transcript` は文字起こし (transcript.v1)。`words[]` の語の間だけ口が動く。
  話者が複数なら `--speaker <名前>=<speaker_id>` を人数ぶん (無ければ全員 A)。
  名前ごとに別のキーが出るので、それぞれのパペットのレイヤーへ書く
- `--wav` に声の音声 (16bit PCM の wav。mp3 なら `ffmpeg -i in.mp3 -ac 1 -ar 16000
  take.wav` で直す) を渡すと、**声の山 (音節) ごと**に口を開ける。無ければ語の頭ごと
- `--open` / `--closed` はパペットの口の束の値の名前 (`get_puppet` の
  `switches.<口>.values`。既定 open / closed)

口パクの規則 (コントアニメの試作で詰めた。`analyze_speech_take` と同じ規則。
docs/_research/2026-12-05-sketch-anime-poc.md):
- 隙間が 0.3 秒未満の語は 1 つの文節にまとめる。日本語の文字起こしは 1 文字ずつ
  時刻に隙間があり、語の間をそのまま閉じると**文節の途中で口が閉じたまま**になる
- 開く合図は語の頭 (`--wav` なら声の山の立ち上がり)。長い語 (0.2 秒超) は語の中でも
  0.2 秒おきに開け直す
- 口は音より **1 コマ先**に開く。開いた形・閉じた形とも**最低 2 コマ**保つ
  (1 コマだけの開閉はちらつく)。1 回に開けている長さは 0.12 秒まで

出力の `keys.<名前>` は段のキー (`{t, value}`)。`flaps.<名前>` は開いている区間
([開く, 閉じる]) で、確かめる用。既定の出力は数行の要約。`--json` で機械可読。
"""

from __future__ import annotations

import argparse
import json
import struct
import sys
import wave
from pathlib import Path
from typing import Any, NoReturn

OPEN_S = 0.12
"""1 回に口を開けている長さの上限 (秒)."""
REFLAP_S = 0.2
"""長い語の中で口を開け直す間隔 (秒)."""
PHRASE_GAP_S = 0.3
"""これより短い語の隙間は文節の中とみなし、口を動かし続ける (秒)."""
LEAD_FRAMES = 1
"""口を音より先に開けるコマ数."""
HOLD_FRAMES = 2
"""開いた形・閉じた形を保つ最短のコマ数."""
ENV_HOP_S = 0.01
"""声の大きさ (包絡) を測る刻み (秒)."""
PEAK_RADIUS = 5
"""声の山とみなす範囲 (前後の刻みの数。50ms)."""
PEAK_FLOOR = 0.25
"""文節の中で大きい声 (90 パーセンタイル) に対して、山とみなす最低の比."""
RISE_S = 0.04
"""声の山から立ち上がりへ戻す長さ (秒)."""

Span = tuple[float, float]


def _fail(message: str) -> NoReturn:
    print(message, file=sys.stderr)
    raise SystemExit(2)


def _load(path: str) -> dict[str, Any]:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        _fail(f"{path}: expected a JSON object")
    return data


def _speaker_map(pairs: list[str]) -> dict[str, str]:
    """`label=speaker_id` を speaker_id → label に."""
    found: dict[str, str] = {}
    for pair in pairs:
        label, sep, speaker = pair.partition("=")
        if not sep or not label or not speaker:
            _fail(f"--speaker expects <label>=<speaker_id>, got {pair!r}")
        found[speaker] = label
    return found


def _spoken_from_transcript(
    doc: dict[str, Any], speakers: dict[str, str]
) -> dict[str, list[Span]]:
    words = [w for w in doc.get("words") or [] if w.get("type", "word") == "word"]
    _check_speakers(words, speakers)
    spans: dict[str, list[Span]] = {}
    for word in words:
        label = speakers.get(str(word.get("speaker_id"))) if speakers else "A"
        if label is not None:
            spans.setdefault(label, []).append(
                (float(word["start"]), float(word["end"]))
            )
    return spans


def _check_speakers(words: list[dict[str, Any]], speakers: dict[str, str]) -> None:
    present = sorted({str(w.get("speaker_id")) for w in words if w.get("speaker_id")})
    missing = sorted(set(speakers) - set(present))
    if missing:
        _fail(f"speaker ids {missing} are not in the transcript (it has {present})")


def _spoken_from_map(doc: dict[str, Any], singer: str) -> dict[str, list[Span]]:
    lines = doc.get("lyric_lines") or []
    if not lines:
        return {}
    return {singer: [(float(x["start_sec"]), float(x["end_sec"])) for x in lines]}


def _clip(span: Span, start: float, duration: float) -> Span | None:
    a = max(span[0] - start, 0.0)
    b = min(span[1] - start, duration)
    return (a, b) if b > a else None


def _phrases(spans: list[Span]) -> list[Span]:
    """隙間の短い語をつないで文節にする."""
    out: list[Span] = []
    for a, b in sorted(spans):
        if out and a - out[-1][1] < PHRASE_GAP_S:
            out[-1] = (out[-1][0], max(out[-1][1], b))
        else:
            out.append((a, b))
    return out


def _word_onsets(spans: list[Span], phrase: Span) -> list[float]:
    """文節の中の語の頭 (長い語は REFLAP_S おきに開け直す)."""
    out: list[float] = []
    for a, b in spans:
        if phrase[0] <= a < phrase[1]:
            out += [a + k * REFLAP_S for k in range(int((b - a) / REFLAP_S - 1e-9) + 1)]
    return sorted(out)


def _flap(t: float, until: float, end: float, fps: float) -> list[float]:
    hold = HOLD_FRAMES / fps
    a = max(t - LEAD_FRAMES / fps, 0.0)
    b = min(a + OPEN_S, until - hold, end)
    return [a, max(b, a + hold)]


def _phrase_flaps(onsets: list[float], end: float, fps: float) -> list[list[float]]:
    hold = HOLD_FRAMES / fps
    out: list[list[float]] = []
    for i, t in enumerate(onsets):
        until = onsets[i + 1] - LEAD_FRAMES / fps if i + 1 < len(onsets) else end + hold
        flap = _flap(t, until, end, fps)
        if not out or flap[0] >= out[-1][1] + hold - 1e-9:
            out.append(flap)
    return out


class Envelope:
    """台詞の音声の大きさ (10ms 刻みの RMS を 3 刻みでならしたもの)."""

    def __init__(self, path: str) -> None:
        with wave.open(path, "rb") as take:
            if take.getsampwidth() != 2:  # noqa: PLR2004 - 16bit PCM だけ受ける
                _fail(f"{path}: expected 16-bit PCM wav (convert with ffmpeg first)")
            rate, channels = take.getframerate(), take.getnchannels()
            raw = take.readframes(take.getnframes())
        values = struct.unpack(f"<{len(raw) // 2}h", raw)[::channels]
        hop = max(1, int(rate * ENV_HOP_S))
        rms = [
            (sum(v * v for v in values[i : i + hop]) / hop) ** 0.5
            for i in range(0, len(values) - hop + 1, hop)
        ]
        self.values = [sum(rms[max(0, i - 1) : i + 2]) / 3 for i in range(len(rms))]

    def onsets(self, phrase: Span) -> list[float]:
        """文節の中の声の山の立ち上がり (秒)."""
        i0, i1 = int(phrase[0] / ENV_HOP_S), int(phrase[1] / ENV_HOP_S) + 1
        seg = self.values[i0:i1]
        if not seg:
            return []
        floor = PEAK_FLOOR * sorted(seg)[int(0.9 * (len(seg) - 1))]
        return [
            max(phrase[0], (i0 + i) * ENV_HOP_S - RISE_S)
            for i in range(1, len(seg) - 1)
            if _is_peak(seg, i, floor)
        ]


def _is_peak(seg: list[float], i: int, floor: float) -> bool:
    window = seg[max(0, i - PEAK_RADIUS) : i + PEAK_RADIUS + 1]
    return seg[i] > floor and seg[i] == max(window) and seg[i] > seg[i - 1]


def _onsets(spans: list[Span], phrase: Span, envelope: Envelope | None) -> list[float]:
    return envelope.onsets(phrase) if envelope else _word_onsets(spans, phrase)


def mouths(
    spoken: dict[str, list[Span]],
    start: float,
    duration: float,
    *,
    fps: float = 30.0,
    envelope: Envelope | None = None,
) -> dict[str, list[list[float]]]:
    result: dict[str, list[list[float]]] = {}
    for label, spans in spoken.items():
        clipped = sorted(c for c in (_clip(s, start, duration) for s in spans) if c)
        flaps = [
            [round(a, 3), round(b, 3)]
            for phrase in _phrases(clipped)
            for a, b in _phrase_flaps(
                _onsets(clipped, phrase, _shifted(envelope, start)), phrase[1], fps
            )
        ]
        if flaps:
            result[label] = flaps
    return result


def _shifted(envelope: Envelope | None, start: float) -> Envelope | None:
    """包絡の時刻をシーンの頭からの相対にそろえる."""
    if envelope is None:
        return None
    shifted = Envelope.__new__(Envelope)
    shifted.values = envelope.values[round(start / ENV_HOP_S) :]
    return shifted


def step_keys(
    flaps: dict[str, list[list[float]]], opened: str, closed: str
) -> dict[str, list[dict[str, Any]]]:
    """開いている区間を、口の束の段のキーにする."""
    return {
        label: [
            {"t": t, "value": value}
            for a, b in spans
            for t, value in ((a, opened), (b, closed))
        ]
        for label, spans in flaps.items()
    }


def _summary(cues: dict[str, Any]) -> str:
    rows = [
        f"{label}: {len(flaps)} flaps {flaps[0][0]}s-{flaps[-1][1]}s"
        for label, flaps in cues["flaps"].items()
    ]
    return "\n".join(rows) or "no mouth (no --map / --transcript)"


def _spoken(args: argparse.Namespace) -> dict[str, list[Span]]:
    if args.map:
        return _spoken_from_map(_load(args.map), args.singer)
    if args.transcript:
        return _spoken_from_transcript(
            _load(args.transcript), _speaker_map(args.speaker)
        )
    return {}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=(__doc__ or "").split("\n", 1)[0])
    parser.add_argument("--start", type=float, required=True)
    parser.add_argument("--duration", type=float, required=True)
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--map")
    source.add_argument("--transcript")
    parser.add_argument("--speaker", action="append", default=[])
    parser.add_argument("--singer", default="A")
    parser.add_argument("--open", default="open")
    parser.add_argument("--closed", default="closed")
    parser.add_argument("--fps", type=float, default=30.0)
    parser.add_argument("--wav")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    if args.duration <= 0:
        _fail("--duration must be positive")
    flaps = mouths(
        _spoken(args),
        args.start,
        args.duration,
        fps=args.fps,
        envelope=Envelope(args.wav) if args.wav else None,
    )
    cues = {
        "duration": args.duration,
        "flaps": flaps,
        "keys": step_keys(flaps, args.open, args.closed),
    }
    print(json.dumps(cues, ensure_ascii=False) if args.json else _summary(cues))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
