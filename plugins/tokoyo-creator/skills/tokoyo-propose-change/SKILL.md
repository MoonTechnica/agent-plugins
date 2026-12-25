---
name: tokoyo-propose-change
description: 他の人のTOKOYO.gamesのゲームに変更を提案するため、同じゲームの中に自分の作業を作って始める。手元で編集できるのは作者に制作中のゲームの参照を許可された人だけで、それ以外の人にはゲームのページから制作画面で編集するよう案内する。ゲームの作者は変わらない。Platform MCPのresolve_app / create_branch / get_git_bundlesを使う。「これを改造して」「リミックスして」「このゲームを直して作者に提案したい」のときに使う。
---

# 他の人のゲームに変更を提案する（作業を始める）

手順の正本は **<kit>/profile/instructions.md §8.6**。ゲームの作者・チームは変わらない。利用者には
「採用」「制作中のゲーム」「公開版」の言葉で話す（main・ブランチ・fork は使わない）。

1. `resolve_app({ reference })` で元ゲームと自分の立場を確認する。本人・所属チームのゲームは `get_app` の通常編集を使う。
2. `contribution.allowed` と `contribution.local_allowed` を確認する。**`local_allowed` が false なら手元では
   編集できない**（ソースを手元に取得できるのは、作者・チームと、作者に制作中のゲームの参照を許可された人だけ）。
   `page_url` を示し、「ゲームのページから参加して、TOKOYO.games の制作画面で AI に頼んで編集してください」と伝えて
   終える。`create_branch` / `get_git_bundles` を呼ばず、公開されたゲームからソースを取り出そうともしない。
3. `local_allowed` が true なら、`my_branches` に続けたい作業があれば再開する。無ければ
   `create_branch({ app_id, request_key: <UUID> })`。再送は同じrequest_keyを使う。返った `base` を利用者に伝える
   （「作者の許可で、制作中のゲームの最新から始めました」）。ゲームの作者は変わらないことも添える。
4. 元ゲームのapp_idと返されたsession_idで `get_git_bundles({ app_id, session_id })`。そのJSONを
   `kit.mjs clone --bundles '<JSON>'` へ渡す。既存の作業は `$tokoyo-pull` で続ける。
5. 素材ツールにもapp_id・session_idを渡す。自分の作業を編集し、`$tokoyo-push` で検証する。作者への提案は `$tokoyo-propose`。

提案には1つの目的を入れる。掲載情報は頼まれない限り変えない。生成やpushが成功しても、作者のゲームと公開版は変わらない。

制作中のゲームの中身・重なりの詳細と、手元へのソースの取得は、作者・チーム、または作者が明示的に許可した人だけ。
許可が取り消されると、手元からの取得・push は断られる（続きは制作画面で行う）。
