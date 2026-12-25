# エージェントによる漫画・Webtoon制作

## プロジェクトを開く

Opusiaに接続してプロジェクトを選び、制作依頼の会話を開始または再開する。プロジェクトの制作方針、発注範囲、画像生成の経路と予算を確認する。ローカルのエージェントとプラグインは同梱CLIを使える。Managed Agentではプロジェクトにこのスキルが登録されていることも確認する。作画の前に、実行環境でNode.js、`playwright-core`、ChromeまたはChromiumが利用できることを確認する。導入と実行コマンドは[書き出し](#保存した版を書き出す)を参照する。

|工程|エージェントが行うこと|完了の確認|
|---|---|---|
|企画・脚本|[媒体と尺](story-length.md)と[ストーリー構成](story-structure.md)を先に読む。読者と読後感から型を選び、ビートを台割りまたは縦読み区間へ配分する。シリーズ設定・人物設定を保存する場合は `put_document` で対応する既存の文書形式を使う|今回の問いと決着、先に残す問い、見せ場とその前後、ページ数またはコマ数が決まっている|
|ネーム|既存話は `list_comic_episodes` と `get_comic_episode` で特定する。MCPが返す `format`、`sheets`、`version` を使う。[保存前の紙面確認](#保存前の紙面確認)を行ってから `put_comic_episode` で保存する|単ページ・見開きまたは区間を実読し、各コマとセリフが意図した位置にある|
|設定素材|ネームに登場する人物・衣装・場所・時間帯・小物を洗い出し、映像・既刊の確定素材を再利用する。足りない資料を揃える|各ページ・区間で必要な参照の素材IDが分かる|
|作画|対象単位の `reference` でPNGと作画指示を取り出し、ページの狙いとコマごとの補足を添える。下記の生成手順で候補を画像素材として登録する|素材プレビューでネームと照合し、ぶち抜き・構図・効果・空きが読める|
|採用・写植|`apply_comic_artwork` で素材IDを対象のページ・区間に採用する。見開きは `spread=true`。 `add_comic_balloon`／`update_comic_balloon` で話者の順、文字、位置、組み方向を調整する|保存した版を読み直し、採用画像、描き文字、吹き出しを重ねた状態で確認した|
|書き出し・納品|最新版のHTMLを取得し、`review` で紙面と写植を確認して `deliver` で指定形式のファイルを作る。読み手が開ける成果物のリンクを返す|実ファイルのページ・区間順、見開きの中央、縦読みの継ぎ目を確認し、話IDと書き出した版を控えた|

既存話を更新する操作には読み取った最新版を渡す。同じ話へ複数の候補を反映するときは採用を順に適用し、返った版を次の更新に使う。競合が返ったら最新版を読み、対象と人の編集を突き合わせ、既存の候補素材IDを再利用する。漫画版とWebtoon版を同じプロジェクトで作るときはそれぞれ別の話として保存し、設定資料や作画素材を共有する。

## 保存前の紙面確認

1. [同梱作例](../SKILL.md#同梱のネーム作例)を表示して構図とラフの密度を確認する。漫画は同梱の `assets/starter.html`、Webtoonは[縦ネームの編集用HTML](../examples/wind-post-vertical.source.html)を参照し、`node scripts/comic.mjs build SOURCE EPISODE.html` で保存用HTMLを作る。各シートの `.comic-overlay` に[Studio共通の吹き出し](dialogue-and-balloons.md)を置き、コマ・話者・位置・尾の先端を指定する。保存後の追加と編集には `add_comic_balloon`、`update_comic_balloon` を使う。小道具上の文字も、対象コマの位置と範囲を指定する。
2. 保存用HTMLを `review` でPNGにし、変更したページを開いて読む。見開きは右・左の単ページと `spread:ページ番号` をそれぞれ確認する。縦読みは変更箇所を含む連続区間も通して読む。片ページへの見開き全体の縮小、下半分の意図しない空白、コマ外に並ぶセリフがあれば、紙面の寸法と吹き出しの親要素を修正して再確認する。
3. ネームの依頼では、骨格と重心が読める棒人間に、コマの意味に必要な手と表情を足す。完成ページの依頼では、そのネームを構図参照にして下記の画像生成を実行し、採用画像を素材として登録して紙面に適用する。完了報告には確認した工程と該当ページを記す。

## 見開きの作成と確認

1. 台割りで実際に向き合う2ページを先に決める。既存話は `get_comic_episode` の `sheets` と元HTMLを読み、扉や白ページを含む開始面を確認する。見開きの右側が8、左側が9なら、話の `main[data-comic]` 直下に `data-pages="8 9"` のシートを一つ置く。[編集用テンプレート](../assets/spread-starter.html)のシートを使い、8・9の独立シートがあればその内容を新しい共有シートに移してから置き換える。
2. SVGの `viewBox="0 0 1600 1100"` を土台にする。右ページは `x=800〜1600`、左ページは `x=0〜800`。共有コマは1回描き、読み始めのページを `data-page` に入れる。上段だけ横切るなら `partial-spread`、1コマで全面を使うなら `full-spread`。片側のコマにはそのページの番号とページ内の順番を付ける。吹き出しは同じシートのオーバーレイに置き、顔、セリフ、手と小物の接点のうち読むのに不可欠な部分はノドから離す。[HTMLの座標と構造](html-authoring.md)
3. `review` を右・左・見開きの3通りで実行して開く。単ページは800×1100、見開きは1600×1100。各単ページは同じ共有シートの該当半面で紙面の高さを使い、全体ではコマ枠や越境する絵がノドで連続する。左右の取り違えや片側の空白があれば `data-pages`、コマ座標、重複した独立ページを修正し、3枚を再確認する。

```sh
node scripts/comic.mjs build assets/spread-starter.html episode.html
node scripts/comic.mjs review episode.html 8 right-8.png
node scripts/comic.mjs review episode.html 9 left-9.png
node scripts/comic.mjs review episode.html spread:8 spread-8-9.png
```

4. `put_comic_episode` で保存し、`get_comic_episode` で `sheets` に `["8", "9"]` が一組として返ることを確認する。ネーム依頼ならこの版とプレビューを共有する。作画まで依頼されたら `reference episode.html spread:8 spread-8-9` で構図参照とプロンプトを取得し、横長の連続した1枚を生成・登録する。 `apply_comic_artwork` にその素材ID、8または9、`spread=true`、最新版を渡し、採用後に保存版で3通りを再確認する。

## 設定素材を揃える

1. 台割りや縦ネームから、人物と衣装、場所と時間帯、繰り返し出る背景、手で扱う小物、車両などの固有物をページ・区間ごとに拾う。人物の身長差や、手掛かりになる道具の見え方まで必要に応じて記録する。映像制作の設定素材を扱う `art-director` の素材分解と確認手順を使う。
2. 同じプロジェクトの `list_slots` と `resolve_slot` でキャラシ、衣装、背景・小物シートの確定版を探す。スロット外の背景マスターや静止画は `search_assets` をプロジェクト全体・画像・`excluded=false` で検索する。ショートアニメなどの動画タイムラインで使った画像もここで確認する。 `get_asset_preview` で見た目と用途を照合し、使える素材は元の素材IDのまま参照する。
3. 必要な人物・衣装、場所と時間帯、固有小物の参照が足りない場合は、先に設定文書を作るか既存文書を更新する。 `art-director` に沿って `generate_material_sheet` またはローカル生成で不足分を用意し、確認した候補を `bind_material_sheet` で確定する。映像と共通の資料はプロジェクトの共通素材として使い、漫画専用の差分が必要なら元の素材を参照した別素材として保存する。
4. 作画ではネームPNGを構図の参照にし、各ページ・区間で使う画像素材IDをモデルの参照入力に指定する。必要に応じてネームの `data-comic-asset` に対象と素材IDを記録する。色付きのアニメ素材から白黒漫画を作る場合は、顔・髪・衣装・場所の構造・小物の形を引き継ぎ、トーンや線の仕上げは漫画の作画指示で指定する。

## 作画とアセット登録

1. `get_comic_episode` で保存済みネームのHTMLを取り出し、`reference` を実行する。返ったJSONの `prompt` はStudioと同じ下書き。[ネームから作画指示を組む](name-to-art.md) に沿って対象単位の狙い、コマID、越境と効果を明記する。
2. 作画参照PNGは `create_upload_ticket` → 発行されたURLにPUT → `register_upload` でプロジェクトへ登録する。素材名に話・ページ・ネームの版などを含め、同じ参照を使う再試行では既存の素材IDを使う。
3. レイアウト参照付きの作画は、既存のページ用キャンバスを再利用するか、`create_canvas` で対象単位の画像キャンバスを用意する。`create_canvas_nodes` に空の画像ノードを渡し、得た `canvas_node_id` を生成依頼へ渡す。ページのHTMLと同じキャンバスにしたい場合は、対象シートの `data-canvas-id`（見開きの片面は `data-right-canvas-id`／`data-left-canvas-id`）を最新のHTMLに保存する。
4. 作品に生成モデルの指定があれば優先する。Opusia側でモデルを選ぶ場合は、指定がなければ画像参照に対応する GPT Image 2.6 を第一候補にし、`get_model_capabilities` で入力要件を確かめる。CodexのACPやプラグインで標準の画像生成が使える場合は、標準ツールを使う。レイアウト参照を最初に渡し、追加素材の役割を指定する。Codexローカル生成は `start_local_generation` → Codex標準の画像生成 → アップロード → `complete_local_generation`。サーバー生成を選んだ場合は `generate_asset` → `get_generation_status` または `wait_for_generations` を使う。
5. `get_asset_preview` で候補を確認し、採用素材を `set_canvas_confirmed` と `apply_comic_artwork` で記録する。吹き出しや効果文字はネームのレイヤーを使い、修正ごとに重ねた画面を見直す。

## 保存した版を書き出す

スキルのフォルダに移動して `node scripts/comic.mjs` を使う。開発リポジトリでは同じCLIを `devenv shell -- comic` で起動する。Node.jsから `playwright-core` が見つからない場合はスキルと同じ作業環境に導入し、`COMIC_CHROME` に利用できるChromeの実行ファイルを指定するか、PlaywrightのChromiumを導入する。クラウドで実行する場合もファイルを保存でき、ブラウザを起動できる環境が必要。

```sh
node scripts/comic.mjs reference episode.html spread:8 spread-8-9
node scripts/comic.mjs review episode.html spread:8 proof.png
node scripts/comic.mjs deliver episode.html pdf manga.pdf
node scripts/comic.mjs deliver episode.html pdf-spreads manga-spreads.pdf
node scripts/comic.mjs deliver episode.html epub manga.epub
node scripts/comic.mjs reference webtoon.html 1 section-1
node scripts/comic.mjs deliver webtoon.html canvas webtoon-CANVAS.zip
node scripts/comic.mjs deliver webtoon.html html webtoon-reader.html
```

`reference` は作画参照PNGとプロンプトJSON、`review` は採用画像と写植を重ねたPNG。対象はページ番号または区間番号で指定し、見開き全体は `spread:` に片側のページ番号を続ける。`deliver html` は両形式で閲覧用HTMLを作る。書き出しには採用画像と必要なフォントを内包した保存済みHTMLを使う。公開先の仕様に従い、依頼された成果物を作る。 [Playwright・PDFとスクリーンショット](https://playwright.dev/docs/api/class-page) ・ [WEBTOON CANVAS・投稿手順](https://webtooncanvas.zendesk.com/hc/en-us/articles/18556588863380-How-to-Publish-on-WEBTOON)

書き出したファイルは必ずOpusiaに登録する。PDFは `application/pdf`、EPUBは `application/epub+zip` のアップロード券と `register_upload` を使い、話の素材IDと書き出し時の版を記録して `share_asset` で渡す。CANVAS用ZIPは中の画像を連番の名前で1枚ずつ `image/png`（JPEGなら `image/jpeg`）として1つのフォルダに登録する。閲覧用HTMLは、保存済みの話と登録した画像・PDFを正とし、手元のHTMLだけで納品を済ませない。汎用アップロードのZIP・HTMLはHyperFrames用の素材種別なので、漫画の納品物の登録には使わない。処理環境で指定形式を書き出せない場合は、保存済みのエピソードと完了した工程、具体的な実行環境の制約を伝える。
