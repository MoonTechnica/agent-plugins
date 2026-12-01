# 調査資料

2026年11月30日確認。講座と研究は作法の参考、実装・フォント・データセットは採用可否の確認に用いた。同梱コード・作例は新規制作。引用先の図版や学習データは収録していない。

|資料|確認内容と設計への反映|
|---|---|
|[小学館・養成講座](https://shincomi.shogakukan.co.jp/training/)・[前編](https://shincomi.shogakukan.co.jp/training/004.html)・[後編](https://shincomi.shogakukan.co.jp/training/005.html)・[構成](https://shincomi.shogakukan.co.jp/training/016.html)|読みやすさ、大小、見開き確認、部分見開き、構成段階の確認を制作手順へ。コマ数の表は本 Skill の作業目安。|
|[集英社・和月伸宏／中田貴大](https://jumpsq.shueisha.co.jp/contents/manganogokui7/interview4.html)|見開き全体の大きな形と、視線の流れ・セリフ量を一緒に検討する実務例。|
|[CELSYS](https://www.clipstudio.net/oekaki/)・[部品の公式解説](https://tips.clip-studio.com/ja-jp/articles/9950)・[MediBang](https://medibangpaint.com/use/2021/09/mangatutorialforbeginners06/)|コマ枠と吹き出しの分離、サイズと流れ、紙面制作の参照。|
|[マンガの原理](https://ndlsearch.ndl.go.jp/books/R100000002-I033905395)・[Understanding Comics](https://ndlsearch.ndl.go.jp/books/R100000002-I000002718095)・[The Visual Language of Comics](https://www.bloomsbury.com/us/visual-language-of-comics-9781441183248/)|公開書誌を確認。全文や図版の検証は行っていない。|
|[Cohn の研究](https://pmc.ncbi.nlm.nih.gov/articles/PMC4076615/)・[Navigating Comics II](https://onlinelibrary.wiley.com/doi/full/10.1002/acp.3086)・[VLRC](https://link.springer.com/article/10.1007/s10579-023-09673-0)|内容の構造と紙面上の構造、空間配置による読み順の変化、コマ関係の注釈。幾何だけの読み順推定を避け、明示順と実読を併用。研究文献とデータの条件は別。|
|[Manga109](https://manga109.github.io/manga109-project-website/en/)|研究用の画像・注釈、通常版と別条件の Manga109-s を案内。サンプルには利用していない。|
|[HyperFrames](https://github.com/heygen-com/hyperframes)|Apache-2.0。HTML を制作に使う例。本実装は固定紙面と作画入力を扱い、モーションやタイムライン依存はない。|
|[Nyamuru](https://github.com/sa-san10/nyamuru-manga-name-studio)|MIT。NDM/OMNY と PWA が公開。今回はブラウザ標準要素を用いた直接編集を選択。|
|[Comic-Web](https://github.com/abuseofnotation/comic-web-markup)・[Manga Storyboard](https://github.com/asu-azure/manga-storyboard)|前者は独自マークアップとレンダラー、[LICENSE](https://raw.githubusercontent.com/abuseofnotation/comic-web-markup/main/LICENSE) は MIT 表記。後者は React と読み順アニメーションで、公開リポジトリ上の利用許諾を確認できなかった。コードの取り込みは行っていない。|
|[Anton Ball](https://www.antonball.dev/blog/2020-08-05-super-hero-layout-css-shapes/)・[ACBF](https://github.com/ACBF-Advanced-Comic-Book-Format/ACBF)|前者は非矩形 CSS の解説、ブログのコードは移植していない。後者は配布・交換仕様のリポジトリが GPL-3.0 表示。テキスト領域と画像が独立しうる先例。|
|[COO](https://github.com/ku21fan/COO-Comic-Onomatopoeia)・[Otomanopee](https://github.com/Gutenberg-Labo/Otomanopee)・[GEKIFUDE SFX](https://github.com/ukr8b3g-cmyk/GEKIFUDE-SFX)・[擬音ジェネレーター](https://oyasumi-gamedev.com/tools/giongo/)|COO の注釈 CC BY 4.0、元画像は別条件。両フォントは順に OFL 1.1 と CC0。ジェネレーターは作者が書き出し素材の商用利用可と記載。実装は環境フォントのみ。|
|[OpenPose](https://github.com/CMU-Perceptual-Computing-Lab/openpose)・[ControlNet](https://github.com/lllyasviel/ControlNet)・[MangaDiffusion](https://arxiv.org/abs/2412.19303)・[DiffSensei](https://openaccess.thecvf.com/content/CVPR2025/papers/Wu_DiffSensei_Bridging_Multi-Modal_LLMs_and_Diffusion_Models_for_Customized_Manga_CVPR_2025_paper.pdf)|構造条件、レイアウトと参照画像の有用性を示す別系統の研究。OpenPose の研究利用条件、ControlNet のコードと annotator の別条件を区別。論文とモデル・データ利用許諾は別。本 Skill はいずれも依存に追加しない。|
|[MDN clip-path](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/clip-path)・[MDN writing-mode](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/writing-mode)・[Playwright](https://playwright.dev/docs/screenshots)|座標、組み方向、ブラウザ出力の公式仕様を確認。Context7 MCP は現在のツール一覧で提供されていなかった。|

## 線画・仕上げと画像生成

2026年12月1日確認。

- 小学館の養成講座では、下描きからコマ枠、人物、背景・効果線へ進み、最後に下描き線を消す。背景の講座では、画面に伝える場所・時間を決め、遠近に応じて線を変え、不要な遠景を省く。効果線は向き・強弱・粗密で動きや注目点を示す。生成には「下描きの役割は配置」「場所を示すコマに目印を残す」「効果線は担当する動きに限定」として反映した。[原稿工程](https://shincomi.shogakukan.co.jp/training/002.html)・[背景の省略と線の強弱](https://shincomi.shogakukan.co.jp/training/007.html)・[集中線と流線](https://www.clipstudio.net/oekaki/archives/151280)
- みうらあきの作例は輪郭を強く、服のしわを細く描き、背景と人物が重なる箇所で白を使って分離する。集英社の講座は黒ベタで明暗差を作り、アミトーンを影や服の色に使う。生成ではこれを線の優先順位と白・黒・薄いトーンの配分として指定した。[CELSYSのペン入れ作例](https://tips.clip-studio.com/ja-jp/articles/1481)・[集英社りぼんのベタ・トーン講座](https://ribonjump.shueisha.co.jp/mangakakottou/contents/island5/02/)
- OpenAIのGPT Image 2.6向けガイドは、漫画をコマごとの具体的な動作で指定し、修正の前に構図など維持する条件を明示する。生成用プロンプトではネームの配置、コマの動作、仕上げの順に伝える。縮小での視線確認や、今回の既定の描き込み配分は、本スキルでの運用判断。[OpenAIの画像プロンプトガイド](https://developers.openai.com/api/docs/guides/image-prompting?model=gpt-image-2.6)
- 集英社の対談では、加藤和恵が目の形の違い、浅田弘幸が骨格や頬骨・表情の描き分けを挙げる。作品に共通する造形と、人物ごとに維持する識別点を作画指示で扱う際の参考にした。[加藤和恵・廣瀬ゆい](https://jumpsq.shueisha.co.jp/contents/manganogokui2/interview3.html)・[浅田弘幸・濱岡幸真](https://jumpsq.shueisha.co.jp/contents/manganogokui11/interview4.html)
- MangaFlow の2026年9月改訂プレプリントは、物語を段階的に漫画へ展開し、画像参照を使って人物と画面構成を制御する研究例。制作工程と参照情報を分けて渡す比較資料として扱った。論文の公開ページを確認し、モデルやデータの導入は行っていない。[MangaFlow v2](https://arxiv.org/abs/2605.28173)
- 日本語の縦組み、禁則、ルビはJLREQを、電子版の固定レイアウトと右開き・左右のページ指定はEPUB 3.3の勧告を参照した。文字の初期サイズと余白は本スキルの既定値で、個別の入稿仕様に合わせて調整する。[W3C 日本語組版処理の要件](https://www.w3.org/TR/jlreq/)・[W3C EPUB 3.3](https://www.w3.org/TR/epub-33/)
