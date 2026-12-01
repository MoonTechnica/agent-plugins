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

## 漫画とWebtoonの制作指針

2026年12月1日確認。各技法の選択表と相互展開の作例は、以下の資料を実務判断に落とし込んだもの。

|資料と種類|採用した点と範囲|
|---|---|
|[小学館・コマ割り前後編](https://shincomi.shogakukan.co.jp/training/004.html) ・ [後編](https://shincomi.shogakukan.co.jp/training/005.html) ・ [構成](https://shincomi.shogakukan.co.jp/training/016.html)|出版社の講座。視線、コマの大小、台割り、構成から読み返す手順。作中のページ密度やコマ数は場面で判断する。|
|[SILENT MANGA AUDITION](https://www.manga-audition.com/rules-guidelines/)|主催編集部による無言漫画の指針。視覚での因果と引きゴマを採用。同賞の台詞制限や投稿仕様は、応募時に限って参照する。|
|[Jim Zub・脚本](https://www.jimzub.com/rambling-about-how-i-write-comics-part-one/) ・ [ページめくり](https://www.jimzub.com/making-comics-page-turns-and-pacing/)|漫画原作者による制作実例。コマごとの描写・文字の指定と、答えを見せるタイミングを取り入れた。|
|[Neil Cohn・読み順の研究](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2013.00186/full)|実験では枠の配置や読者経験が読み順に影響した。右開き漫画では根拠の一つとして用い、読者に実際の順を指してもらう。|
|[Nate Piekos・Blambot](https://blambot.com/pages/comic-book-grammar-tradition)|レタラーによる英語コミックの慣例。発話・放送・画外音を区別する用途に使い、日本語は[W3Cの組版資料](https://www.w3.org/TR/jlreq/)と対象媒体で確認する。|
|[CELSYS・Webtoon制作例](https://www.clipstudio.net/oekaki/archives/174136) ・ [画面と色の使い方](https://www.clipstudio.net/how-to-draw/archives/157055) ・ [CANVAS投稿手順](https://webtooncanvas.zendesk.com/hc/en-us/articles/18556588863380-How-to-Publish-on-WEBTOON)|スマホの可視領域、縦の構図、色と余白を書き出し前から確認する。寸法やサムネイルは投稿先ごとに再確認する。|
|[W3C・固定レイアウトEPUB](https://www.w3.org/TR/epub-fxl-a11y/) ・ [Adobe・印刷マーク](https://helpx.adobe.com/indesign/desktop/print/page-set-up-and-printer-marks/set-printer-marks.html)|固定レイアウトの論理順、見開き、画像の説明。印刷のトンボ、裁ちと塗り足しの意味。出力条件は販売先・印刷所の指定を使う。|

## ネームと画像生成の間で渡す情報

|資料と種類|制作手順への反映|
|---|---|
|[小学館・コマ割り後編](https://shincomi.shogakukan.co.jp/training/005.html) ・ [SILENT MANGA AUDITION・引きゴマ](https://www.manga-audition.com/rules-guidelines/) ・ [Jim Zub・めくりとペース](https://www.jimzub.com/making-comics-page-turns-and-pacing/)|ページ内の順序と見開き全体で見える情報を確認し、めくり前の問いと答えの位置を作画単位の指示に入れる。ページを制作上のシーン単位とする対応はOpusia向けの運用判断。|
|[Jim Zub・脚本から完成稿まで](https://www.jimzub.com/making-comics-progression-script-to-final/) ・ [Blambot・脚本の組み方](https://blambot.com/pages/comic-script-basics)|著者・作画・レタラー間の引き継ぎの実例。ページとコマの番号を明記し、絵に必要な情報と写植する原文を管理する。|
|[漫画描けない・AI漫画の二段階の制作記録](https://note.com/real_ruff2377/n/nb8b95186442d)|作者自身の比較例。脚本からコマの役割・演技・構図を決め、生成直前に画面で確認できる指示に変換する。読み方向と吹き出しは作例でも課題として報告されている。|
|[小学館・フキダシとセリフ](https://shincomi.shogakukan.co.jp/training/006.html) ・ [キャラのビジュアル](https://shincomi.shogakukan.co.jp/training/014.html)|人物と文字の位置をラフから確認し、キャラシで表情・体型・ポーズを用意する。場面固有の演技はネームで決める。|
|[CLIP STUDIO・手のポーズ](https://www.clipstudio.net/oekaki/archives/156489) ・ [表情の目・眉・口](https://www.clipstudio.net/oekaki/archives/152299) ・ [Adobe・キーポーズ](https://www.adobe.com/uk/creativecloud/animation/discover/animation-key-poses.html)|手首・手の面・親指と各指、顔の各部を組み合わせて描く。キーポーズは、姿勢や反応が切り替わる瞬間をコマに選ぶために応用した。|
|[CELSYS・Webtoon制作](https://www.clipstudio.net/how-to-draw/archives/172579) ・ [縦スクロールの構成](https://www.clipstudio.net/how-to-draw/archives/157055)|スマホの可視領域でラフを確認し、区間の焦点と次に見せる情報、継ぎ目を個別に扱う。描く区間と投稿画像の分割は別工程。|
|[OpenAI・画像プロンプト](https://developers.openai.com/api/docs/guides/image-prompting?model=gpt-image-2.6) ・ [画像生成の制約](https://developers.openai.com/api/docs/guides/image-generation) ・ [画像生成・編集の評価](https://developers.openai.com/cookbook/examples/multimodal/image_evals)|漫画の例から、コマごとに具体的な瞬間を書く。下絵から作る例と編集例を、参照の役割、修正範囲、維持する要素の記述に反映。配置の厳密さは参照と候補を照合し、必要に応じて合成する。|

アプリが自動で取り込む項目、書き出しJSONに含まれる項目、採用・再編集の手順はOpusiaの実装を確認して記載した。上記の制作資料とAPI資料は、Opusiaが各項目を自動処理する根拠には用いていない。


## 手描きのページ漫画と画像生成の実践例

出版社の工程、漫画家の実演、公式の画像編集ガイド、作者が公開した作例を確認し、[手描きのページ漫画に仕上げる](hand-drawn-manga.md)にまとめた。

- 小学館とりぼんの工程、みうらあきの実演から、線の強弱、白と黒の分離、局所的なトーン、背景の省略を既定の作画指示に反映した。 [小学館](https://shincomi.shogakukan.co.jp/training/002.html) ・ [集英社りぼん](https://ribonjump.shueisha.co.jp/mangakakottou/contents/island5/02/) ・ [みうらあきの実演](https://tips.clip-studio.com/ja-jp/articles/1481)
- 画像生成の公式例から、具体的な下絵と保存する条件を渡し、一箇所ずつ編集して比較する手順を採用した。 [OpenAI・画像プロンプト](https://developers.openai.com/api/docs/guides/image-prompting?model=gpt-image-2.6) ・ [ComfyUI・インペイント](https://docs.comfy.org/tutorials/basic/inpaint)
- 公開コミックの作者による工程、cubiqの参照の使い分け、RoninDesignsの網点処理から、人物の再利用、構図と画風の分離、網点の後処理を選択肢にした。作例の数値やノード構成は、そのモデルと入力での報告として扱う。 [コミック作者の報告](https://www.reddit.com/r/comfyui/comments/1ccwnxn/) ・ [cubiqの公開例](https://github.com/cubiq/ComfyUI_IPAdapter_plus/discussions/376) ・ [MangaScreen](https://github.com/RoninDesigns/comfyui-mangascreen)

## 生成作画で違和感が出る箇所と修正

[症状別の手順](image-art-direction.md)の根拠。作家の技法は画面の演出判断に、公式資料は機能の使い方に、論文は個別の失敗を検討する観点に用いた。

|資料|取り入れたこと|
|---|---|
|[小学館・背景の省略](https://www.clipstudio.net/oekaki/archives/151224) ・ [佐藤秀峰・コマ間の背景](https://www.clipstudio.net/oekaki/archives/151133)|場所を特定できる手掛かりを置き、同じ場所の寄りでは人物の演技に集中する。|
|[Stan Prokopenko・手のポーズ](https://www.clipstudio.net/oekaki/archives/156489) ・ [みうらあき・ペン入れ](https://tips.clip-studio.com/ja-jp/articles/1481)|手首・手の面・親指と各指の役割、線の太細とトーンを画面で確認する。|
|[OpenAI・画像プロンプト](https://developers.openai.com/api/docs/guides/image-prompting) ・ [画像編集](https://developers.openai.com/api/docs/guides/image-generation) ・ [Gemini・画像生成](https://aistudio.google.com/docs/image-generation)|参照の役割、編集する箇所と維持する見た目を明示する。マスクの精度や利用可能な参照はモデルごとに確認する。|
|[ControlNet](https://arxiv.org/abs/2302.05543) ・ [DiffSensei](https://arxiv.org/abs/2412.07589) ・ [GenEval](https://papers.neurips.cc/paper_files/paper/2023/hash/a3bf71c7c63f0c3bcb7ff67c67b1e7b1-Abstract-Datasets_and_Benchmarks.html)|空間の条件付け、人物参照による一貫性、位置と属性の取り違えを検討する根拠。制作上は、衣装・人物・小道具の位置を別々に観察する。|
|[Midjourney・Style Reference](https://docs.midjourney.com/hc/en-us/articles/32180011136653-Style-Reference) ・ [Diffusers・IP-Adapter](https://huggingface.co/docs/diffusers/using-diffusers/ip_adapter) ・ [生成の再現性](https://huggingface.co/docs/diffusers/using-diffusers/reusing_seeds)|画風参照の影響を変えられる環境では、同じ条件で比較する。設定名と適用範囲は基盤と版で異なる。|
|[ComfyUI・Inpainting](https://docs.comfy.org/tutorials/basic/inpaint) ・ [CLIP STUDIO PAINT・網点レイヤー](https://help.clip-studio.com/en-us/manual_en/180_layers/Tone_layers.htm)|部分編集と、原画の輪郭や写植から分けて網点を仕上げる流れ。|
