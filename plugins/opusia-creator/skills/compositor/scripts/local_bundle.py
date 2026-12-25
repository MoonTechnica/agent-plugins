"""`get_composition_bundle` の結果を、手元で snapshot できるフォルダに書き出す.

    python3 <SKILL_DIR>/scripts/local_bundle.py <bundle.json> <out_dir>

`<bundle.json>` は `get_composition_bundle` の返り (JSON) をそのまま保存したもの。
`<out_dir>` は**空か無いフォルダ** (上書きしない)。

## 何のためにあるか

本文の素材は変数で受ける (`data-var-src` の映像・音声、モーションの層の
`model_<asset_id>`。パペットの部品の絵と画像の板もこれ)。書き出しでは投入の直前に
サーバが URL を渡すが、`hyperframes snapshot` / `check` は**宣言の `default`** しか
読まない。本文の `default` は空なので、そのまま撮ると素材が出ない (パペットは
`puppet: no url for drawing …` で止まる)。ここで束ねた素材の署名 URL を、入口の
`data-composition-variables` の `default` に入れる。

**書き出したフォルダは確認専用**。`default` に入れた署名 URL は 1 時間で切れるので、
このフォルダの本文を `put_composition_bundle` に渡さない。直すのは元の本文。

## 依存と呼び方

標準ライブラリだけ (Python 3.9 で動く)。`python3 <path>` で呼ぶ。

終了コード: 0 = 書き出した / 2 = 読めなかった・書けなかった。
"""

from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path
from typing import Any

_DECLARATION = re.compile(r"(\sdata-composition-variables=)'([^']*)'")
_USAGE = "usage: python3 local_bundle.py <bundle.json> <out_dir>"


class BundleError(Exception):
    """書き出せない (読めない・上書きになる・外へ出るパス)."""


def _is_empty_slot(variable: dict[str, Any]) -> bool:
    return variable.get("type") == "string" and not variable.get("default")


def _with_url(variable: dict[str, Any], urls: dict[str, str]) -> dict[str, Any]:
    url = urls.get(str(variable.get("id")))
    return {**variable, "default": url} if url else variable


def _fill_defaults(entry: str, urls: dict[str, str]) -> tuple[str, list[str]]:
    """入口の宣言の `default` に URL を入れる. (本文, 空のままの id)."""
    match = _DECLARATION.search(entry)
    if match is None:
        return entry, []
    declared = [
        _with_url(variable, urls)
        for variable in json.loads(html.unescape(match.group(2)))
    ]
    value = (
        json.dumps(declared, ensure_ascii=False, separators=(",", ":"))
        .replace("&", "&amp;")
        .replace("'", "&#39;")
    )
    rewritten = f"{match.group(1)}'{value}'"
    empty = [str(v.get("id")) for v in declared if _is_empty_slot(v)]
    return entry[: match.start()] + rewritten + entry[match.end() :], empty


def _is_used(variable_id: str, texts: list[str]) -> bool:
    """宣言の外で使われているか. モーションの層は素材の id だけで指すことがある."""
    asset_id = variable_id.removeprefix("model_")
    return any(asset_id in _DECLARATION.sub("", text) for text in texts)


def _target(out: Path, name: str) -> Path:
    path = (out / name).resolve()
    if out.resolve() not in path.parents:
        msg = f"file path escapes the output folder: {name}"
        raise BundleError(msg)
    return path


def _read(source: Path) -> tuple[dict[str, str], str, dict[str, str], str]:
    """(files, entry, 変数 id → URL, CLI の名前と版)."""
    try:
        bundle = json.loads(source.read_text(encoding="utf-8"))
        urls = {v["variable_id"]: v["url"] for v in bundle.get("variables", [])}
        version = bundle.get("hyperframes_version")
        cli = f"hyperframes@{version}" if version else "hyperframes"
        return dict(bundle["files"]), str(bundle["entry"]), urls, cli
    except (OSError, ValueError, KeyError, TypeError) as error:
        msg = f"could not read the bundle: {error}"
        raise BundleError(msg) from error


def write_local(source: Path, out: Path) -> tuple[int, int, list[str], str]:
    """書き出す. (ファイル数, URL を入れた数, 空のままの id, CLI の名前と版)."""
    files, entry_name, urls, cli = _read(source)
    if out.exists() and any(out.iterdir()):
        msg = f"{out} is not empty (this script does not overwrite)"
        raise BundleError(msg)
    targets = {name: _target(out, name) for name in files}
    files[entry_name], empty = _fill_defaults(files.get(entry_name, ""), urls)
    # 差し替えで残った宣言は枠ではない (使う所が無いので、空でも画に出ない)
    empty = [i for i in empty if _is_used(i, list(files.values()))]
    for name, path in targets.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(files[name], encoding="utf-8")
    return len(files), len(urls), empty, cli


def _report(out: str, count: int, given: int, empty: list[str], cli: str) -> None:
    print(f"wrote {count} files to {out} · {given} variables given urls")
    if empty:
        print("still empty (unbound): " + ", ".join(empty))
    print("urls expire in 1 hour; do not put these files back")
    print(f"next: npx -y {cli} check {out} --json --at-transitions")


def main(argv: list[str]) -> int:
    if len(argv) != 2:  # noqa: PLR2004 - two positional arguments
        print(_USAGE, file=sys.stderr)
        return 2
    try:
        count, given, empty, cli = write_local(Path(argv[0]), Path(argv[1]))
    except BundleError as error:
        print(str(error), file=sys.stderr)
        return 2
    _report(argv[1], count, given, empty, cli)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
