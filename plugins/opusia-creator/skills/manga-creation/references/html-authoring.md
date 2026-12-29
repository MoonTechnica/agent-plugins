# HTML の契約

左右をまたぐネームと作画は、`data-pages="8 9"` のように右→左の2ページを一つの横長シートに持たせる。作画一枚を採用する場合はStudioの「見開き」表示で読み込むか、MCPで片側の番号と `spread=true` を渡す。単ページとサムネイルでは、同じシートのうち各ページに対応する半分を表示する。

一話につき一つの HTML。 `main[data-comic]` の直下に読み順で `section.comic-sheet[data-pages]`。単面は 800×1100、見開きは 1600×1100（SVG の `viewBox` と座標の基準）。`section.comic-sheet` の `style` に `width` / `height` を書かない。紙面の大きさは読む画面が決める。右ページを後半の x=800〜1600、次の左ページを x=0〜800 に置く。 `data-start="left"` なら先頭単面の後からペア。 `right` なら先頭からペア。表紙を含めて先頭が単面なら left を選ぶ。 `data-pages` は表示番号で、1 以外からの開始も可能。表紙と本文の間に必要な白ページは原稿に明記する。

SVG は紙面の低い描画層。clipPath はコマごとに ID を付け、最後に越境人物を置く。重ねゴマは背景と枠をひとまとまりにして上へ置く。HTML の .comic-overlay は SVG より上。 `--x/y/w/h` はシート全幅・全高基準のパーセント。 `--z` と DOM 順で重なりを決める。跨る要素を別々の半面に複製しない。カスタム SVG と CSS が使える。

`data-panel`、`data-page`、`data-order` と安定 ID を持たせる。任意の `data-place/shot/angle/direction/continuity/references` は JSON に引き継がれる。人物には `data-character/pose/expression/facing/gaze`。話の参照素材は `[data-comic-asset]` に ID を付け、`data-kind`、`data-for`、`data-source` で種類、対象の ID、ファイルパスまたは既存の素材 ID を示す。ファイルパスは元 HTML から解決する。 `main[data-characters]` に使用 ID を空白区切りで登録する。セリフは `[data-balloon] > span` に置き、 `data-panel-ref/speaker/kind/tail/writing/group` を必要に応じて使う。 `data-sfx` も安定 ID を持つ。本文以外の案内は `.guide`。

HTML は携帯可能な制作ファイル。 `<!-- comic:styles -->`、`<!-- comic:balloons -->`、`<!-- comic:reader -->` をビルドで展開する。吹き出し用マーカーは紙面と閲覧領域の後、リーダー用マーカーの手前に置く。Webtoonの縦スクロールでは吹き出し用マーカーを置き、ページ選択のリーダーは省く。作例と書き出しは、[Studioと共通の吹き出しプリセット](dialogue-and-balloons.md)を描画する。アセット URL の代わりに SVG や data URL を使えばオフラインでも同じ表示になる。リーダーの必須構造は starter.html を参照。

各話の作画設定は `main[data-comic]` の直下に保存する。`<aside data-comic-style hidden>黒ベタと薄い網トーン</aside>` に画材・仕上げ、`<aside data-comic-drawing hidden>横長の目、角のあるあご、長い手足</aside>` に絵柄の特徴を記す。作品設定や場面情報を記す `data-comic-brief` と併用する。アプリの「作画設定」からも編集できる。MCP・ACP・プラグインからは話の HTML を取得し、同じ要素を更新して保存する。

コマ枠より上に置いた越境人物は、その人物の `data-panel-ref` で対象コマを指定する。人物の演技は、`data-bones` に重心と関節、`data-hands` に左右の手・指・接点、`data-expression` に眉・目・口、`data-gaze` に見る対象を記す。これらは任意で、画角に含まれる情報を必要に応じて書く。ショットは `data-shot="close"`、角度は `data-angle="profile"` のように併記する。ノドをまたいで描いた共有コマは `data-technique="partial-spread"` または `full-spread` を指定する。

コマの技法と人物属性はネームの構造と引き継ぎJSONに残り、Studioで作画指示にも展開される。[生成欄に自動で入る情報と補い方](name-to-art.md#現行のopusiaに情報を渡す)を参照。効果線は紙面直下のSVG内にパス・線で描き、描き文字の `data-sfx` や作画補助の `.guide` とは別の層に置く。

同じフォルダを Skill ローダーの探索パス（例 `.agents/skills/manga-creation`）へ配置する。Opusia の ACP とプラグインパッケージの公開対象は既存レジストリ経由。リポジトリ内では `devenv shell -- comic build SOURCE OUTPUT` を使う。

配布版では Node.js で `node scripts/comic.mjs build SOURCE OUTPUT` を実行する。HTML のビルドに追加ライブラリは不要。撮影・検査・PDF では Playwright Core と Chromium を使う。必要に応じて展開したフォルダで `npm install --no-save playwright-core`、`npx playwright-core install chromium` を実行する。既設の Chrome や Chromium を使う場合は、実行ファイルを `COMIC_CHROME` で指定する。

保存済みのHTMLからStudioと同じ作画参照・プレビュー・納品ファイルを作るには、同梱CLIの `reference`、`review`、`deliver` を使う。[エージェントの書き出し手順](agent-workflow.md#保存した版を書き出す)
