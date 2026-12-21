# Godot 4.5.1 のブラウザ描画

設計時は §1、負荷や画質の確認は §2。写実の素材と光は [photoreal.md](../../game-art-direction/references/photoreal.md)。
[Web 書き出し](https://docs.godotengine.org/en/4.5/tutorials/export/exporting_for_web.html) と
[レンダラー比較](https://docs.godotengine.org/en/4.5/tutorials/rendering/renderers.html) が前提。
オフラインの章と API は [official-engine.md](../../game-godot/references/official-engine.md)。

## 1. 最初からブラウザに合わせる

- スターターの **Compatibility / WebGL 2 / WebAssembly / single-threaded** を維持する。
  スマホのブラウザも同じ経路。Forward+、Mobile レンダラー、WebGPU、拡張、別の JS 描画やワーカーを必須にしない。
  起動・キャンバスの寸法・ファイル取得は Shell、内部 3D 解像度は `TokoyoQuality` に任せる。HTML・WASM・DPR を作品から差し替えない。
- **先に光と材質で見せる**。空、焼いた光、必要な範囲の影、AO マップ、静的な反射プローブ、通常の霧を使う。
  SSAO、SSR、SDFGI、体積霧、被写界深度、デカールに重要な情報を預けない。Glow は簡易版。全画面の色補正や画面コピーは高解像度ほど重い。
  エッジが目立てば高画質で 3D MSAA 2× を比較する。FXAA、TAA、FSR を前提にしない。MSAA は光沢のちらつきには効かない。
- **描く量を制限する**。同じメッシュと材質を共有する。自動インスタンシングは Forward+ の機能。反復する背景は小区画に分けた MultiMesh、
  遠景は import の Mesh LOD や可視距離を使う。標準 Web テンプレートは遮蔽カリングが無効なので、見通せない部屋は区画単位で非表示にする。
  大きな区画を一つに結合すると画面外の物も描き続ける。
  不透明な面を基本に、葉など明確な切り抜きは Alpha Scissor、透過は見せ場に絞る。影を落とす面とライトの重なりも数える。
- **遠くでちらつかせない**。テクスチャは表示面積に応じて縮め、繰り返す面は 2 のべき乗を出発点にする。
  3D 用のミップマップを作り、斜めに長く見える床や道には異方性フィルタを試す。粗さのミップには対応する法線と正しいチャンネルを指定する。
  headless では 3D の自動検出が動くと仮定しない。PC とモバイルの圧縮先を両方残し、配布容量を測る。
- **初回を短く保つ**。Web の主 PCK は丸ごと起動前に届く。Kit の `dist/assets/godot/game.pck` と追加分を分けて測る。
  `dist/.artifact-index.json` の `files` から `bundles/` 配下と対戦サーバー用のファイルを除いて `size` を合計する。
  **初期合計はエンジン込みで 64 MiB まで**。固定の `game.js`・`game.wasm` の合計が約 36.6 MiB なので、主 PCK とその他の初期ファイルで使えるのは約 27.4 MiB。
  この 2 ファイルを除いた合計が 10 MiB を超えると警告になる。各 PCK 単体の上限も 64 MiB。
  使わない素材や変換前後の重複を外し、後半の地域は追加 pack に分ける。内部解像度を下げても配布サイズは減らない。
  初見の材質で止まる場合、必要な組み合わせだけを選択画面や短い導入で一度描く方法を実測する。非表示の生成や shader baker に頼らない。

## 2. 書き出したゲームで原因を分ける

通常の Kit ビルド後、[実画面の観察](../../game-playtest/references/visual-observation.md) の範囲で、
**初回開始 → 移動して初めての物を映す → 同じ場所に戻る**。端末・ブラウザ、画面寸法、画質・倍率、入力を記録する。
ブラウザのコンソールに WebGL 2 / Compatibility が出るか、シェーダー、テクスチャ、拡張、コンテキスト喪失のエラーがないかを確認する。
デスクトップの実行、スマホ幅の描画、実機は別の結果。実際に動かせない経路は未確認と記す。

Safari でも、影を有効にしたときに日なたまで暗くならないか照合する。iPhone シミュレーターで再現したため、付属の
`daylight.tscn` は [`web_ios`](https://docs.godotengine.org/en/4.5/tutorials/export/feature_tags.html) で太陽の動的な影を既定で切る。
平面の固定物は [焼いた影](../../game-art-direction/references/photoreal.md) も使える。対象端末で確かめてから `allow_web_ios_shadows` で戻せる。
ネイティブ iOS とブラウザを区別する。全ゲームに一律に適用される設定ではない。

| 症状 | 同じ経路で一つずつ変えて比較する |
|---|---|
| 初回だけ止まる | 転送、エンジン起動、画像の展開・GPU 転送、最初のシェーダー使用を分ける。再訪だけ速くても初回は別に報告する |
| 画面を小さくすると速い | 3D の画素数、透明面の重なり、全画面処理、MSAA、影を順に確認。2D の HUD と入力は固定する |
| 小さくしても遅い | 描画命令数、マテリアルの切り替え、メッシュ密度、物理・AI・シーン追加を調べる。読み込みと生成をフレームに分散する |
| 高低で明るさが変わる | 影付きの加算とトーンマップの適用位置が変わり得る。高の 1.0 と自動調整時の 0.92、低の影なしで、同じ日なた・影・目印を比較する |
| 再訪で重くなる | 離れた場所の Node、signal、配列、素材参照を調べる。タブを離れている時間はフレーム計測から外し、復帰時の操作・状態を確認する |

取得できる項目を `design/performance.md` に短く残す。起動時間と、操作中のフレーム間隔（中央値・遅い側の p95・最大）、描画命令数を分ける。
Godot の `Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME` と `RENDER_TOTAL_PRIMITIVES_IN_FRAME` が手掛かり。
ブラウザが返さない GPU メモリは不明とする。目安は 60 fps で 16.7 ms、30 fps で 33.3 ms、24 fps で 41.7 ms。
[端末別の目標](../../game-design/references/performance-risk.md) に従い、軽くした後も入力、当たり判定、目標の視認性、手動の画質選択を維持する。
