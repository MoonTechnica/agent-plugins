r"""パペットの表情・ポーズが、台本と基本の語彙に足りているかを数える.

    python3 <SKILL_DIR>/scripts/puppet_coverage.py --puppet <puppet.json> \
        [--expression smile --expression angry ...] [--pose point ...] \
        [--tier core|extended]

## 何のためにあるか

コントアニメの費用は「何枚描くか」で決まる。少なすぎると 2 話目でまた描き、多すぎると
使わない差分に払う。**過不足なく用意する**ために、次の 3 つを数える
(語彙の表は references/puppets.md §5):

- `missing_needed`: 字コンテが使う名前 (`--expression` / `--pose`) なのに
  パペットに無いもの。**足すまでシーンが組めない**
- `missing_core`: 基本の語彙 (`--tier extended` なら拡張まで) なのに無いもの。
  1 話目で揃える
- `renamed`: 語彙の言い換え (`happy` → `smile` など)。名前を揃えると次の話の字コンテが
  そのまま当たる。`patch_puppet` で付け替える
- `notes`: 作りの不足 (笑いの表情が笑いの口の組を持たない・照れが頬染めを出さない・
  後ろ姿が目と口を隠さない)

`base` は予約名 (何も差し替えない素の状態) なので数えない。

入力は `get_puppet` の `doc` (puppet.v1) を保存した JSON。標準ライブラリだけ。
終了コード: 0 = 字コンテの名前が揃っている / 1 = 字コンテの名前が足りない /
2 = 入力が読めなかった.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any, NoReturn

CORE: dict[str, list[str]] = {
    "expressions": [
        "smile",
        "laugh",
        "angry",
        "surprised",
        "sad",
        "troubled",
        "deadpan",
    ],
    "poses": [
        "point",
        "arms_crossed",
        "hand_chin",
        "shrug",
        "raise_hand",
        "hands_up",
        "bow",
    ],
}
EXTENDED: dict[str, list[str]] = {
    "expressions": [
        "embarrassed",
        "smug",
        "scared",
        "cry",
        "thinking",
        "shock",
        "serious",
    ],
    "poses": [
        "hands_on_hips",
        "head_hold",
        "wave",
        "cheer",
        "slump",
        "facepalm",
        "back",
    ],
}
#: よくある言い換え → 語彙の名前
ALIASES: dict[str, str] = {
    "happy": "smile",
    "joy": "smile",
    "grin": "laugh",
    "laughing": "laugh",
    "mad": "angry",
    "anger": "angry",
    "surprise": "surprised",
    "shocked": "shock",
    "sorrow": "sad",
    "worried": "troubled",
    "confused": "troubled",
    "neutral": "deadpan",
    "blank": "deadpan",
    "blush": "embarrassed",
    "shy": "embarrassed",
    "fear": "scared",
    "crying": "cry",
    "think": "thinking",
    "pointing": "point",
    "cross_arms": "arms_crossed",
    "thinking_pose": "hand_chin",
    "hands_raised": "hands_up",
    "bowing": "bow",
    "hand_on_hips": "hands_on_hips",
    "waving": "wave",
    "back_view": "back",
}
RESERVED = "base"


def _fail(message: str) -> NoReturn:
    print(f"puppet_coverage: {message}", file=sys.stderr)
    raise SystemExit(2)


def _load(path: str) -> dict[str, Any]:
    try:
        doc = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        _fail(f"{path} を読めません: {error}")
    doc = doc.get("doc", doc) if isinstance(doc, dict) else doc
    if not isinstance(doc, dict) or doc.get("schema") != "puppet.v1":
        _fail("puppet.v1 の文書 (get_puppet の doc) を渡します")
    return doc


def _names(doc: dict[str, Any], kind: str) -> set[str]:
    return set(doc.get(kind) or {}) - {RESERVED}


def _vocabulary(tier: str) -> dict[str, list[str]]:
    if tier == "core":
        return CORE
    return {kind: CORE[kind] + EXTENDED[kind] for kind in CORE}


def _missing(have: set[str], wanted: list[str]) -> list[str]:
    unique = dict.fromkeys(wanted)
    return [name for name in unique if name not in have and name != RESERVED]


def _renamed(doc: dict[str, Any]) -> dict[str, str]:
    have = _names(doc, "expressions") | _names(doc, "poses")
    return {name: ALIASES[name] for name in sorted(have) if name in ALIASES}


def _hidden_parts(doc: dict[str, Any]) -> set[str]:
    return {part["id"] for part in doc.get("parts", []) if part.get("hidden")}


def _expression_notes(doc: dict[str, Any]) -> list[str]:
    expressions = doc.get("expressions") or {}
    notes = [
        f"{name}: 笑いの口の組 (mouth) が無い。喋ると口が真顔に戻る"
        for name in ("smile", "laugh")
        if name in expressions and not expressions[name].get("mouth")
    ]
    blush = _hidden_parts(doc)
    shows = expressions.get("embarrassed", {}).get("visible") or {}
    if "embarrassed" in expressions and not any(shows.get(p) for p in blush):
        notes.append("embarrassed: 頬染め (hidden の部品) を visible で出していない")
    return notes


def _pose_notes(doc: dict[str, Any]) -> list[str]:
    back = (doc.get("poses") or {}).get("back")
    if back is None:
        return []
    visible = back.get("visible") or {}
    if any(visible.get(part) is False for part in ("eyes", "mouth")):
        return []
    return ["back: 後ろ姿で目と口を隠していない (visible で eyes / mouth を false に)"]


def coverage(
    doc: dict[str, Any], need: dict[str, list[str]], tier: str
) -> dict[str, Any]:
    vocabulary = _vocabulary(tier)
    have = {kind: _names(doc, kind) for kind in vocabulary}
    return {
        "missing_needed": {kind: _missing(have[kind], need[kind]) for kind in have},
        "missing_core": {kind: _missing(have[kind], vocabulary[kind]) for kind in have},
        "renamed": _renamed(doc),
        "notes": _expression_notes(doc) + _pose_notes(doc),
        "counts": {kind: len(names) for kind, names in have.items()},
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=(__doc__ or "").splitlines()[0])
    parser.add_argument("--puppet", required=True, help="puppet.v1 の JSON")
    parser.add_argument("--expression", action="append", default=[])
    parser.add_argument("--pose", action="append", default=[])
    parser.add_argument("--tier", choices=["core", "extended"], default="core")
    args = parser.parse_args(argv)
    need = {"expressions": args.expression, "poses": args.pose}
    report = coverage(_load(args.puppet), need, args.tier)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    lacking = report["missing_needed"].values()
    return 1 if any(lacking) else 0


if __name__ == "__main__":
    raise SystemExit(main())
