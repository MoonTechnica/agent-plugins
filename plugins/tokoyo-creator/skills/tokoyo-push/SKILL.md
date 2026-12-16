---
name: tokoyo-push
description: 手元で作った TOKOYO.games のゲームを Platform に送る。git で commit し、Creator Kit の CLI で outputs/ の 3 点（source.bundle = 新しい commit の差分 bundle・dist.tar.gz・build-report.json）を作って検査し、begin_build → アップロード → submit_build → 完了待ち → 取り込み直しまでを `kit.mjs push` 1 回で行い、下書きにする。「送って」「push して」「Platform に上げて」「試遊できるようにして」のときに使う。push, submit, upload, build.
---

# Platform に送る

作業ディレクトリ（`.tokoyo.json` のあるところ）で行う。`<kit>` は `.tokoyo.json` の `kit_root`。
手順・結果の扱い・エラーは **`<kit>/profile/instructions.md` §8.3〜§8.5 が正本**。要点:

貢献ブランチでは最初に `get_contribution_policy({ app_id })` で最新の禁止事項・ガイドラインを取得し、
依頼と差分全体の遵守を確認する。抵触する場合は該当規約と理由を述べて送信を拒否する。
その `revision` を `kit.mjs push --policy-revision <revision>` に渡す（`begin_build` / `submit_build` へ渡る）。
`CONTRIBUTION_POLICY_CHANGED` は規約を取り直して遵守を再確認する。規約の取得失敗では送信しない。

設定済みSDKをこの作業の固定版として使う。推薦SDKの更新だけを理由に `get_sdk()` / `setup` を再実行しない。失効・撤回された版だけは、返された復旧手順で新しい版を取得して再ビルドする。

1. `source/` の変更を `git commit` する（未 commit の変更があると `pack` が断る。作者は `kit.mjs clone` が設定した本人のまま）。
2. `outputs/build-report.json` を書く（§2）。
3. `node <kit>/scripts/kit.mjs push --message '<利用者向けの 1 行>'`（貢献ブランチでは `--policy-revision <revision>` も）。
   `kit.mjs build` → pack → check → begin_build → アップロード（LFS → 3 点）→ submit_build → 完了まで待つ → pull を 1 回で行い、
   **最後の結果の JSON だけ**を出す。**`get_build` を会話で繰り返し呼ばない**（待つのはコマンドの中）。
   `check` が落ちたら送らずにエラーで止まるので、直して commit し 3. から。資格情報が無いと言われたら `kit.mjs login`。
   結果の `status`: `ready`（`pulled` に取り込み直しの結果）/ `failed`（`validation[].report_url` を読んで直す）/
   `rejected`（`error` が `STALE_BASE` などのコード。§8.4・§8.5）/ `timeout`（Platform ではまだ動いている。後で 1 回だけ
   `kit.mjs wait --job-id <job_id>` で待つ）。`--request-key` を省くと新しい UUID。同じ送信をやり直すときだけ、結果の `request_key` を渡す。
4. `ready` なら **`node <kit>/scripts/kit.mjs open --url <editor_url>` で制作画面をブラウザに開く**（この会話で最初の `ready` のときだけ。
   開けない環境では `opened: false` になるだけ。`open` がエラーで終わっても止まらない）。開けたかどうかに関わらず、**`editor_url` を返事の最後に目立つ形で毎回示す**
   （正式な試遊は制作画面。手元で Store とランキングを調べる場合は `debug-platform` で試遊用データに接続できる。instructions §8.7）。取り込み直しは `push` が済ませている。
   `STALE_BASE` は `$tokoyo-pull`（= `git pull --rebase`）してから 3. から（§8.4）、ほかのエラーは §8.5。公開は `$tokoyo-publish`（投稿・非公開は制作画面で利用者が行う）。
   同じ利用者の別の送信が動いているとき（`generation_already_running`）は、`push` がその終わりを待ってから同じ `request_key` で送り直す。

未公開版の購入動作を確かめる商品は、`ready` の `app_version_id` を固定して Platform MCP の
`list_test_products` / `register_test_product` / `set_test_product_enabled` で準備できる。
登録には `app_id`・`app_version_id`・固定の `product_id` UUID・`product_name`・
`kind`（`durable` / `consumable`）・正の価格文字列 `coins` を渡す。応答が不明でも同じ
`product_id` と同じ条件で再実行し、別商品を作らない。一覧は `next_cursor` で最後まで確認する。
ゲームは既存の共通 commerce API と Host 購入画面を使い、独自の模擬残高・確認画面を追加しない。
これはPreview専用で、実残高・作者売上・公開販売には触れない。公開商品の登録・公開・実購入は代行しない。

## 送った後: 直したエラーの確認

公開中のゲームのエラーを直す依頼だったときは、送って `ready` になり公開されたあと、次の集計（当日分は未集計。`get_app_insights` の `computed_through` で集計済みの日が分かる）で `list_error_groups` を見て、そのグループが新しい版で出なくなったか確かめる。出なくなったら `resolve_error_group` に直した版を渡す。まだ出るなら、`get_error_group` の新しいスタックから直し直す。公開前の版（ready 直後）では確かめられない。
