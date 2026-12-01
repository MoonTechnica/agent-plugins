---
name: manga-creation
description: Create, review, and hand off right-to-left manga and vertical-scroll WEBTOON in Opusia, with HTML storyboards, editable balloons, and artwork generated for each format.
---

# 漫画ネーム制作

最初に媒体を決める。WEBTOONでは[縦スクロール制作](references/webtoon.md)を先に読み、ネームで各区間の演出・余白・つなぎ方を決めてから作画する。隣接区間を並べてスマホ幅で読み、継ぎ目と見せ場の出現順を直してから完成とする。以下のページ・見開きの手順は右開き漫画に使う。

1. 読者、ジャンル、尺、画風、右開きの開始面を確定する。連作では前話の結末を読み、キャラの状態と未回収の約束を引き継ぐ。
2. 登場人物・場所・衣装・小道具の ID と参照を揃える。Opusia では `art-director` のキャラシ、背景マスター、ラインナップ、画風マップを再利用する。
3. 各ページの役割、見開きの見せ場、めくり前の問いと次面の答えを書く。視点人物が知る情報と読者が知る情報を分ける。
4. コマ割りとカメラを決め、人物の位置、目線、動作とセリフを同時にラフに置く。セリフを組むときは[吹き出しと写植](references/dialogue-and-balloons.md)を読み、読み順、改行、文字の余白を決める。紙面を縮小して視線を追う。
5. [HTML の契約](references/html-authoring.md) に従い、一話を一つの HTML として保存する。テンプレートは [starter.html](assets/starter.html)。特殊なコマは SVG で記述し、吹き出しは別レイヤーに置く。
6. 単ページ、見開き、一覧でブラウザ表示し、全ページ・全見開きを撮る。 [品質基準](references/quality.md) で見つけた問題を修正し、修正後を再撮影する。
7. 承認された構図から作画用 PNG と JSON を出す。[画像生成への引き渡し](references/image-generation.md) に従い、コマ／ページ／見開きの単位を選ぶ。生成環境がある場合は画像を受け取り、下絵の上、吹き出しの下に置く。
8. 完成候補はセリフを隠して読み、道具・手元・動作の結果が前後でつながるか確かめる。サムネイルで見せ場、原寸でペン入れと小道具を確認する。背景の細線が主役と競合する箇所を直し、吹き出しを再調整する。次話へ残す設定・衣装・時系列・持ち物を短く記録する。

**写植の完了条件（必須）**。納品物・作例・スクリーンショットに載るすべてのセリフを、読者が見る寸法で実際にレンダリングして読む。不自然な改行、見切れ、輪郭に近すぎる文字を見つけたら、吹き出しの幅・高さ・配置と文字サイズを調整し、必要に応じて文節で改行を指定する。修正後に同じ表示で全行を読み直し、問題が解消するまで提出しない。縦読みはスマホ幅とWeb・デスクトップのリーダーで確認する。 [写植の仕上げ手順](references/dialogue-and-balloons.md#仕上げの確認)

- 物語、テンポ、ショット、連続性 → [ネームの演出](references/storytelling.md)
- 変形ゴマ、越境、視線、見開き → [紙面設計](references/layout.md)
- 人物、背景、描き文字、効果 → [画面の要素](references/drawing.md)
- 吹き出しの位置、形、尾、文字サイズ、長いセリフ → [吹き出しと写植](references/dialogue-and-balloons.md)
- 調査経緯と採用判断 → [出典](references/research-sources.md)


## Opusiaで共同編集する

1. list_comic_episodes で対象の話を選ぶ。get_comic_episode の include_html を false にすると版とページ構成だけを確認できる。コマ割り・SVG・見開き構成を変えるときは話のHTMLを読み、put_comic_episode に更新HTMLと episode_id、読み取った base_version を渡す。新しい話はIDと版を省いて作る。
2. 吹き出しの追加には add_comic_balloon、修正には update_comic_balloon を使う。どちらもページ番号（WEBTOONではセクション番号）と読み取った版を渡す。追加結果に次の操作で使う吹き出しIDと版が返る。日本語は原則縦書きにし、短いセリフは作例・スクリーンショットでも一列に収める。改行が不自然な場合は本文を変えず、吹き出しの寸法や文字サイズ・折り返しを調整する。「っ」などの文字も含め一字ずつ目視で確認する。
3. 既存の画像生成ツールで作画し、採用する画像素材IDを apply_comic_artwork へ渡す。見開き全体に一枚を採用するときは spread=true。生成時の指示と参照素材は生成履歴に残り、ページまたは見開きのAIキャンバスで再編集できる。吹き出しは別レイヤーに置く。
4. 版が進んでいたら最新版を取り直し、人の変更を含めて編集する。Web版とデスクトップ版は同じプロジェクト文書を開く。開いている画面には「話を再読み込み」で取り込める。

### PDFとEPUBの納品

アプリではエピソードの「その他の操作」から「PDFを書き出す」を開く。ページ順では見開きの右ページが先になり、見開きを1枚にする設定では中央を横断する絵をそのまま残す。作画を採用済みの紙面は、吹き出しを重ねた状態で出力する。

電子書籍向けはアプリの「EPUBを書き出す」を使う。固定レイアウトと右開き、見開きの左右をEPUBのメタデータに記録する。販売先独自の入稿条件が指定されている場合は、その条件も確認する。

ローカルの自立したネームHTMLからは、同梱スクリプトの `node scripts/comic.mjs pdf EPISODE.html EPISODE.pdf` を使う。見開きを一枚にする場合は末尾に `spreads` を付ける。Node.js、Playwright Core、Chromiumが必要。アプリ上で生成した吹き出しプリセットの見た目を確実に反映する場合は、コミック画面のPDF書き出しを使う。

### 導入と作例

同名のフォルダを利用するエージェントの Skill 探索先に置く。Opusia では既存の Skill レジストリから利用できる。配布版の `examples/` には『風待ちポスト』の全16ページと技法カタログを収録している。ブラウザで閲覧する場合は `examples/wind-post.html` を開く。編集は `*.source.html` から始め、`node scripts/comic.mjs build SOURCE OUTPUT` でブラウザ用HTMLを作り直す。ブラウザの導入と起動方法は [HTML の契約](references/html-authoring.md) を参照。
