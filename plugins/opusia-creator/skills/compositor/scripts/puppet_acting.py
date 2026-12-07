r"""台詞の解析から、パペットの芝居のキーを置く時刻を出す.

    python3 <SKILL_DIR>/scripts/puppet_acting.py --cues <speech_cues.json> \
        [--take-at <秒>] [--layer-start <秒>] [--fps 24]

## 何のためにあるか

芝居の中身 (誰がうなずく・どの表情に替える) はあなたが決める。けれど**時刻の計算**
(相手の行末はレイヤーの何秒か・まばたきを置いてよい隙間・口パクだけで持たせすぎの区間)
はその場で暗算しない。references/puppet-scene.md の規則に沿ってここで出す:

- `nods`: 聞き手のうなずきを置いてよい時刻 = **相手の行末** (§2.4 L2)。行末から聞き手
  自身が喋り出すまでが 0.25 秒未満なら出さない (詰まった掛け合いで動くと声の邪魔になる)
- `blink_slots`: 話者ごとに、**自分の台詞と台詞の間** (0.3 秒以上) の区間。まばたきと
  表情の差し替えはこの中に置く (§2.3 F2 / F3。語の途中に置かない)
- `long_holds`: 1 人が 6 秒を超えて喋り続ける区間 (間が 0.3 秒未満の行はつなぐ)。
  カットを割る → 寄る → 小さな変化の順で持たせる (§0.4)

入力は `analyze_speech_take` の解析文書 (`speech_cues.v1`。`get_document` で
読んだ JSON を保存したもの) か、その `lines` だけの JSON。時刻はテイクの秒。
`--take-at` (テイクの 0 秒がシーンの何秒か = 音声レイヤーの
`start - media_start`) と `--layer-start` (パペットのレイヤーの `start`) を
渡すと、**パペットのキーの時刻 (レイヤーの出からの秒)** で出す。
`--fps` を渡すとコマに丸める。

標準ライブラリだけ。終了コード: 0 = 出せた / 2 = 入力が読めなかった.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any, NoReturn

#: 聞き手がうなずく余白 (相手の行末 → 自分の喋り出し)
NOD_ROOM = 0.25
#: まばたきを置ける最短の隙間 / これ未満の間はつないで 1 続きの喋りとみなす
GAP = 0.3
#: 口パク・目パチだけで持たせる上限 (§0.4)
LONG_HOLD = 6.0

Line = dict[str, Any]


def _fail(message: str) -> NoReturn:
    print(f"puppet_acting: {message}", file=sys.stderr)
    raise SystemExit(2)


def _line(raw: object) -> Line | None:
    if not isinstance(raw, dict):
        _fail("lines の各行はオブジェクトです")
    start, end = raw.get("start"), raw.get("end")
    if not all(isinstance(v, (int, float)) for v in (start, end)):
        _fail("各行に start / end (秒) が要ります")
    who = raw.get("character_id")
    return {"who": str(who), "start": start, "end": end} if who else None


def _load(path: str) -> list[Line]:
    try:
        with Path(path).open(encoding="utf-8") as f:
            doc = json.load(f)
    except (OSError, ValueError) as error:
        _fail(str(error))
    raw = doc.get("lines") if isinstance(doc, dict) else doc
    if not isinstance(raw, list) or not raw:
        _fail("lines がありません")
    lines = [line for line in map(_line, raw) if line]
    return sorted(lines, key=lambda line: line["start"])


class Clock:
    """テイクの秒 → パペットのキーの秒 (レイヤーの出から)."""

    def __init__(self, take_at: float, layer_start: float, fps: int | None) -> None:
        self.shift = take_at - layer_start
        self.fps = fps

    def __call__(self, t: float) -> float:
        t += self.shift
        if self.fps:
            t = round(t * self.fps) / self.fps
        return round(t, 3)


def _cast(lines: list[Line]) -> list[str]:
    return sorted({line["who"] for line in lines})


def _own(lines: list[Line], who: str) -> list[Line]:
    return [line for line in lines if line["who"] == who]


def _has_room(lines: list[Line], who: str, after: float) -> bool:
    """`after` から `who` が次に喋り出すまでに、うなずく余白があるか."""
    starts = [o["start"] for o in _own(lines, who) if o["start"] >= after]
    return not starts or min(starts) - after >= NOD_ROOM


def nods(lines: list[Line], clock: Clock) -> list[dict[str, Any]]:
    return [
        {"character_id": who, "t": clock(line["end"])}
        for line in lines
        for who in _cast(lines)
        if who != line["who"] and _has_room(lines, who, line["end"])
    ]


def blink_slots(lines: list[Line], clock: Clock) -> dict[str, list[list[float]]]:
    out: dict[str, list[list[float]]] = {}
    for who in _cast(lines):
        own = _own(lines, who)
        out[who] = [
            [clock(a["end"]), clock(b["start"])]
            for a, b in zip(own, own[1:])
            if b["start"] - a["end"] >= GAP
        ]
    return out


def _runs(own: list[Line]) -> list[list[float]]:
    """間が GAP 未満の行をつないだ、喋り続けている区間."""
    runs: list[list[float]] = []
    for line in own:
        if runs and line["start"] - runs[-1][1] < GAP:
            runs[-1][1] = max(runs[-1][1], line["end"])
        else:
            runs.append([line["start"], line["end"]])
    return runs


def long_holds(lines: list[Line], clock: Clock) -> list[dict[str, Any]]:
    holds = [
        {
            "character_id": who,
            "start": clock(start),
            "end": clock(end),
            "seconds": round(end - start, 3),
        }
        for who in _cast(lines)
        for start, end in _runs(_own(lines, who))
        if end - start > LONG_HOLD
    ]
    return sorted(holds, key=lambda hold: hold["start"])


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=(__doc__ or "").splitlines()[0])
    parser.add_argument("--cues", required=True, help="speech_cues.v1 の JSON")
    parser.add_argument("--take-at", type=float, default=0.0)
    parser.add_argument("--layer-start", type=float, default=0.0)
    parser.add_argument("--fps", type=int, default=None)
    args = parser.parse_args(argv)
    lines = _load(args.cues)
    clock = Clock(args.take_at, args.layer_start, args.fps)
    result = {
        "nods": nods(lines, clock),
        "blink_slots": blink_slots(lines, clock),
        "long_holds": long_holds(lines, clock),
    }
    print(json.dumps(result, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
