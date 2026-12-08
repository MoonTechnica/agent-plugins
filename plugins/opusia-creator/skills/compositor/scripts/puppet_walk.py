r"""切り絵のパペットを歩かせる・走らせるキー (足・腕の振りと体の上下) を出す.

    python3 <SKILL_DIR>/scripts/puppet_walk.py --start <秒> --duration <秒> \
        --legs leg_l,leg_r [--arms arm_l,arm_r] [--body body] \
        [--gait walk|run] [--travel <px>] [--fps 24]

## 何のためにあるか

歩きは同じ形の繰り返しで、1 歩ごとに足を振り、腕を逆に振り、体を上下させる。
これを手でキーに書くと数十個になり、左右の取り違えと間隔のずれが必ず出る。
**どこを歩かせるか (何秒から何秒・どの部品) はあなたが決め、キーはここで出す。**

- 足: 1 歩ごとに前後へ振る (左右は逆)。`ease-in-out`
- 腕: 同じ側の足と逆に振る (右足が前のとき右腕は後ろ)
- 体 (`--body`): 接地で沈み、足が交差する所で戻る。`--travel` を渡すと体を
  その px だけ横に運ぶ (板ごと動かすならノードのキーで動かし、ここは 0 のまま)

出力は `{"keys": {"rotation": {...}, "offset": {...}}}`。パペットのレイヤーの
`puppet.keys` の同じ部品の欄に**入れ替えで**書く (歩きの区間の前後に別のキーがあるなら、
区間の外のキーだけ残して足す)。時刻はレイヤーの出からの秒で、`--fps` でコマに丸める。

| | walk (既定) | run |
|---|---|---|
| 1 歩 | 0.5 秒 (12 コマ) | 0.33 秒 (8 コマ) |
| 足の振り | ±20° | ±35° |
| 腕の振り | ±15° | ±40° |
| 体の上下 | 6 px | 14 px |

値は `--step` / `--swing` / `--arm-swing` / `--bob` で上書きできる。

標準ライブラリだけ。終了コード: 0 = 出せた / 2 = 入力が正しくない.
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from typing import Any, NoReturn

GAITS: dict[str, dict[str, float]] = {
    "walk": {"step": 0.5, "swing": 20.0, "arm_swing": 15.0, "bob": 6.0},
    "run": {"step": 1 / 3, "swing": 35.0, "arm_swing": 40.0, "bob": 14.0},
}
EASE = "ease-in-out"
Key = dict[str, Any]


def _fail(message: str) -> NoReturn:
    print(f"puppet_walk: {message}", file=sys.stderr)
    raise SystemExit(2)


def _pair(raw: str | None, what: str) -> list[str]:
    if raw is None:
        return []
    names = [name.strip() for name in raw.split(",") if name.strip()]
    if len(names) != len(("left", "right")):
        _fail(f"{what} は左,右 の 2 つを , で区切って渡します")
    return names


def _snap(t: float, fps: int | None) -> float:
    return round(t * fps) / fps if fps else round(t, 4)


def beats(start: float, duration: float, step: float, fps: int | None) -> list[float]:
    """半歩ごとの時刻 (接地 → 交差 → 接地 …)。最後は区間の終わり."""
    count = max(2, math.floor(duration / (step / 2) + 1e-9))
    times = [_snap(start + i * step / 2, fps) for i in range(count)]
    end = _snap(start + duration, fps)
    if times[-1] < end:
        times.append(end)
    return sorted(set(times))


def _swing(times: list[float], amplitude: float, sign: float) -> list[Key]:
    """接地 (偶数の拍) で前後の端、交差 (奇数) で 0。最後は 0 に戻す."""
    keys: list[Key] = []
    for index, t in enumerate(times):
        last = index == len(times) - 1
        phase = 0.0 if index % 2 or last else (1 if index % 4 == 0 else -1)
        keys.append({"t": t, "value": round(sign * phase * amplitude, 3), "ease": EASE})
    return keys


def _body(times: list[float], bob: float, travel: float) -> list[Key]:
    first, span = times[0], (times[-1] - times[0]) or 1.0
    keys: list[Key] = []
    for index, t in enumerate(times):
        last = index == len(times) - 1
        y = 0.0 if index % 2 or last else bob
        x = travel * (t - first) / span
        keys.append({"t": t, "value": [round(x, 2), round(y, 2)], "ease": EASE})
    return keys


def _value(args: argparse.Namespace, name: str) -> float:
    given = getattr(args, name)
    return GAITS[args.gait][name] if given is None else float(given)


def _limbs(args: argparse.Namespace, times: list[float]) -> dict[str, list[Key]]:
    rotation: dict[str, list[Key]] = {}
    for names, amplitude, sign in (
        (_pair(args.legs, "--legs"), _value(args, "swing"), 1.0),
        (_pair(args.arms, "--arms"), _value(args, "arm_swing"), -1.0),
    ):
        for side, name in enumerate(names):
            rotation[name] = _swing(times, amplitude, sign * (1 - 2 * side))
    return rotation


def walk_keys(args: argparse.Namespace) -> dict[str, Any]:
    times = beats(args.start, args.duration, _value(args, "step"), args.fps)
    keys: dict[str, Any] = {"rotation": _limbs(args, times)}
    if args.body:
        keys["offset"] = {args.body: _body(times, _value(args, "bob"), args.travel)}
    return {"keys": keys, "steps": len(times) // 2}


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=(__doc__ or "").splitlines()[0])
    parser.add_argument("--start", type=float, required=True, help="レイヤーの出から")
    parser.add_argument("--duration", type=float, required=True)
    parser.add_argument("--legs", required=True, help="左足,右足 の部品の id")
    parser.add_argument("--arms", default=None, help="左腕,右腕 の部品の id")
    parser.add_argument("--body", default=None, help="上下させる (運ぶ) 部品の id")
    parser.add_argument("--gait", choices=sorted(GAITS), default="walk")
    parser.add_argument("--step", type=float, default=None, help="1 歩の秒")
    parser.add_argument("--swing", type=float, default=None)
    parser.add_argument("--arm-swing", type=float, default=None)
    parser.add_argument("--bob", type=float, default=None, help="体の沈み (px)")
    parser.add_argument("--travel", type=float, default=0.0, help="横に運ぶ px")
    parser.add_argument("--fps", type=int, default=None)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = _parser().parse_args(argv)
    if args.start < 0 or args.duration <= 0:
        _fail("--start は 0 以上、--duration は正の秒です")
    if args.step is not None and args.step <= 0:
        _fail("--step は正の秒です")
    print(json.dumps(walk_keys(args), ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
