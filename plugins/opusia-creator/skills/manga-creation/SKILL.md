---
name: manga-creation
description: Plan, storyboard, draw, letter, review, adapt, and deliver page manga and vertical-scroll webcomics or WEBTOON. Use for 漫画, 縦読み, 読み切り, 連載, 単行本, ネーム, コマ割り, 見開き, story structure, chapter and volume length, comic pacing, page-to-panel drawing prompts, balloon layout, hand-inked manga, consistent generated artwork, reducing AI-looking image artifacts, manga-to-Webtoon conversion, and Opusia comic editing.
---

# 漫画・Webtoon制作

## 制作手順

1. **企画**。読者、ジャンル、作品形式、言語、読む方向、尺、画風、公開・入稿先を定める。読み切りは読後に残す変化、連載は今話の決着と次話へ持ち越す問いを決める。誌面の一話、単行本一巻、縦読みのコマ数は[媒体と尺の目安](references/story-length.md)で確認する。
2. **脚本**。[ストーリー構成と緩急](references/story-structure.md)から作品に合う型を選ぶ。各場面で誰が何を望み、どう選び、何が変わるかを書く。前話から時系列、人物の状態、未回収の問いを引き継ぐ。見せる事実とまだ隠す事実、絵・セリフ・効果音の役割を決め、台割りとネームを見直す。[コマごとの演出](references/storytelling.md)
3. **ネーム**。[同梱作例](#同梱のネーム作例)を開き、依頼に近いページまたは区間で、ラフの密度と読み順を確認する。ページ・見開き（Webtoonでは区間）の役割を決め、一コマずつ描く瞬間と読み順を記録する。人物、視線、動作、吹き出し、効果音を同時にラフで置く。右開き漫画は実際の開始面と綴じを決め、めくり前後と見開きで確認する。Webtoonはスマホの画面内に入る範囲と見せ場までの距離を確認する。両方作る場合はビートと台詞を共有し、配置は媒体ごとに組む。[紙面設計](references/layout.md) ・ [縦スクロール制作](references/webtoon.md) ・ [ページ漫画とWebtoonの相互展開](references/adaptation.md)
4. **作画と写植**。ページの狙いと、ページ番号付きのコマ指示を同じ版のネームPNGと一緒に渡す。人物は棒人間のアタリで重心・関節を示し、必要な手と表情だけ足す。越境・効果線はネームに描き、位置や範囲を指示に記す。[ネームから作画プロンプトを組む](references/name-to-art.md) 人物・場所・衣装・小道具の参照を揃え、各コマの焦点、シルエット、明暗、背景の情報量を決める。セリフと原画を編集可能な状態で持ち、媒体ごとに組み直す。[作画と効果](references/drawing.md) ・ [吹き出しと写植](references/dialogue-and-balloons.md)
5. **実読と納品**。ネームと完成稿をそれぞれ、誘導表示を隠し、対象の紙面・リーダー・スマホ寸法で通読する。飛んだコマ、話者違い、見せ場の先読み、動作の断絶、行の見切れを位置付きで直し、前後を含めて再読する。書き出したファイルでもページ順や継ぎ目を確認する。[品質確認](references/quality.md) ・ [印刷・電子・翻訳の納品](references/delivery.md)

## Opusiaで制作する

エージェントが企画から納品まで担当する場合は、[MCPとCLIを使う制作手順](references/agent-workflow.md)を最初に読む。

- 作画前に[設定素材を揃える](references/agent-workflow.md#設定素材を揃える)。同じプロジェクトの映像・漫画で確定したキャラシ、背景、小物、衣装を元の素材IDで使い、不足分は `art-director` の手順で用意する。
- [HTML の契約](references/html-authoring.md) に従い、一話を一つの HTML にまとめる。[ページ漫画テンプレート](assets/starter.html) を使い、保存前に[紙面をレンダリングして確認する](references/agent-workflow.md#保存前の紙面確認)。縦読みの属性と区間指定は[縦スクロール制作](references/webtoon.md#ネームでスクロールを設計する)に従う。
- ページ漫画は単ページ・見開き・一覧、縦読みは隣接区間をつないだスマホ幅と広いリーダーで確認する。ネーム確定後、作画用PNGと生成欄の下書きを照合する。ネームの役割、ページ・コマの対応、越境や効果の指定を補ってから生成し、採用候補は吹き出しの下に置く。[画像生成への引き渡し](references/image-generation.md)
- 画風の指定がない白黒のページ漫画では、初回の作画プロンプト冒頭に `Japanese manga-style` を置く。候補を読んで調整が必要なコマを特定し、[手描きのページ漫画に仕上げる](references/hand-drawn-manga.md)に沿って線や背景を指定する。
- 漫画・Webtoonの生成画で人物、手、光、線、質感、色に違和感が出たら、[生成作画の違和感を見つけて直す](references/image-art-direction.md)を使って修正範囲を決め、候補を比較する。
- 写植では全セリフを納品寸法で実際にレンダリングする。不自然な改行、見切れ、余白不足は、枠・文字サイズ・文章を組み直して同じ寸法で再確認する。[写植の仕上げ手順](references/dialogue-and-balloons.md#仕上げの確認)
- 技法の根拠は[調査資料](references/research-sources.md)を参照する。新しいノウハウや掲載先の条件を調べるときは、[一次資料の確認手順](references/research-sources.md#新しいノウハウを調べる手順)に沿って、適用できる範囲を確かめる。

## Opusiaで共同編集する

1. list_comic_episodes で対象の話を選ぶ。get_comic_episode の include_html を false にすると版とページ構成だけを確認できる。コマ割り・SVG・見開き構成を変えるときは話のHTMLを読み、put_comic_episode に更新HTMLと episode_id、読み取った base_version を渡す。新しい話はIDと版を省いて作る。
2. 吹き出しの追加には add_comic_balloon、修正には update_comic_balloon を使う。どちらもページ番号（WEBTOONではセクション番号）と読み取った版を渡す。追加結果に次の操作で使う吹き出しIDと版が返る。日本語は原則縦書きにし、短いセリフは作例・スクリーンショットでも一列に収める。改行が不自然な場合は本文を変えず、吹き出しの寸法や文字サイズ・折り返しを調整する。「っ」などの文字も含め一字ずつ目視で確認する。
3. 既存の画像生成ツールで作画し、採用する画像素材IDを apply_comic_artwork へ渡す。見開き全体に一枚を採用するときは spread=true。生成時の指示と参照素材は生成履歴に残り、採用した作画のAIキャンバスで再編集に使える。候補の素材IDを控え、採用後に紙面を再読み込みして吹き出しとの重なりを確認する。
4. 版が進んでいたら最新版を取り直し、人の変更を含めて編集する。Web版とデスクトップ版は同じプロジェクト文書を開く。開いている画面には「話を再読み込み」で取り込める。

### PDFとEPUBの納品

アプリではエピソードの「その他の操作」から「PDFを書き出す」を開く。ページ順では見開きの右ページが先になり、見開きを1枚にする設定では中央を横断する絵をそのまま残す。作画を採用済みの紙面は、吹き出しを重ねた状態で出力する。

電子書籍向けはアプリの「EPUBを書き出す」を使う。固定レイアウトと右開き、見開きの左右をEPUBのメタデータに記録する。販売先独自の入稿条件が指定されている場合は、その条件も確認する。

ローカルのネームHTMLからは `node scripts/comic.mjs deliver EPISODE.html pdf EPISODE.pdf` でStudioと同じ吹き出しを含むPDFを作る。見開きを一枚にする場合は `pdf-spreads` を指定する。Node.js、Playwright Core、Chromiumが必要。

### 同梱のネーム作例

- [『風待ちポスト』全16ページ](examples/wind-post.html)（[編集用HTML](examples/wind-post.source.html)）。4ページで棒人間の骨格・手と封筒の接点・目線、4〜5ページでぶち抜きと段抜きを確認する。
- **見開きネーム**。上段の水車をノド越しに見せ、下段を右から左へ読む[8〜9ページ](examples/preview/wind-post-spread-8-9.png)と、雨上がりの光を左右いっぱいに見せる[14〜15ページ](examples/preview/wind-post-spread-14-15.png)。編集するときは全16ページのHTMLで右ページを選び、表示を「見開き」に切り替える。
- **見開きの編集用テンプレート**。[2ページ分のネームHTML](assets/spread-starter.html)を複製するか、`section` を既存原稿に組み込む。[見開きの作成と確認](references/agent-workflow.md#見開きの作成と確認)に沿って右・左・全体を確認してから保存する。
- [『風待ちポスト』縦ネーム4区間](examples/wind-post-vertical.html)（[編集用HTML](examples/wind-post-vertical.source.html)）。4ページの同じ場面を短い引き、手元の寄り、縦に長い斜めゴマ、枠のない落下と着水に組み直した。スマホ幅で開き、3〜4区間の継ぎ目と着水が見えるタイミングを確認する。
- [漫画技法カタログ](examples/techniques.html)（[編集用HTML](examples/techniques.source.html)）。名前が分からないコマ割りや効果を紙面で見比べる。

漫画とWebtoonの閲覧用HTMLはブラウザで開き、Opusiaの「ネームを読み込む」で編集にも使える。編集用HTMLは `node scripts/comic.mjs build SOURCE OUTPUT` で、Studioと同じ吹き出しを表示する閲覧用HTMLにする。ツールの導入手順は[HTMLの契約](references/html-authoring.md)を参照。
