# 写実的な 3D をプレイ画面で作る

フォトリアル、実写のような質感を目指すときに読む。既存の画風と作者の指定を優先する。
Web の前提と測り方は [ブラウザ描画](../../game-3d-and-bundles/references/web-rendering.md)、
公式 4.5 の本文・4.5.1 の型定義の場所は [official-engine.md](../../game-godot/references/official-engine.md)。

## 1. 代表場面で合わせる

- 企画時は `design/style-guide.md` に、場所・時刻・光の来る方向、実寸の基準、プレイ時の視点と主役までの距離を書く。
  参考写真のどこを再現したいかを具体化する。例えば「雨上がりの石段。乾いた角は白く、窪みだけ街灯が長く映る。足場の縁は逆光でも読める」。
- 実装時はその画角で、主役、足元、奥の目印を一度に見せる小さな範囲から作る。1 単位 = 1 m。
  カメラの高さ・視野角・近クリップを実寸に合わせ、最も近づく距離と普段の距離を往復する。
  階段、窓枠、家具の厚みや輪郭、光を拾う面取りは形で作る。細かい傷は法線と粗さへ。隠れた裏面はカリングする。
- 既存素材と `$game-asset-tools` §3.5 を確認する。写実に適合するスキャンや PBR 付き GLB は、全周の欠け、陰影の焼き付き、縮尺、接地と視認距離で選ぶ。
  写真にある強い影・反射を色に残すと、移動しても光が付いて来る。実写の背景を使う場合も視差、遮蔽、光の向きを 3D と揃える。
- 乾いた木、石、塗装、布は基本的に非金属。露出した金属だけ金属度を上げる。水濡れ・手で磨かれた部分は粗さの分布で見せる。
  模様の大きさを実寸で合わせ、広い面の反復は継ぎ目、材質の切り替え、汚れの位置で崩す。光の調整前に一括で色を塗り替えない。

## 2. 同じ面のマップを組む

既に正しく見える GLB の材質・係数・UV は保持する。地面などに新しく貼るなら、同じ供給元・`pack`・模様・向きの組を使う。
`search_stock_assets(kind="image", query="dark planks")` などで探し、必要なマップだけ結果の `stock_id` で取り込む。ID を推測しない。
取得済みの画像でも縮小後の寸法・縦横比・柄のずれを確認する。

| 画像 | 入力名 | Godot での扱い |
|---|---|---|
| Diffuse / color | `albedo` | sRGB。強い照明を含まない地色 |
| nor_gl / NormalGL | `normal_gl` | 接線空間 +Y。UV と接線が必要。DX しか無い場合だけ `normal_dx` で G を一度反転 |
| Poly Haven の arm / ORM | `orm` | R = AO、G = roughness、B = metallic。`ORMMaterial3D` の AO も有効にする |
| 個別のグレースケール | `roughness` と任意の `ao`・`metallic` | `StandardMaterial3D`。各 R を使い、金属マスクがあれば係数 1、無ければ非金属 |

法線・遮蔽・粗さ・金属度はデータ。色補正、`look.gd recolor`、色用の圧縮変換をかけない。
glTF の metallic-roughness だけから R に AO が入っているとは判断できない。`rough_ao`、光沢、鏡面、変位も別の用途。
光沢マップは粗さと明暗が逆。材質全体を濡らす前に、入手先の定義と各チャンネルを確認する。

### Godot の圧縮 import と材質作成

`<kit>/skills/game-art-direction/assets/photoreal/` に制作ツールと任意のシーンがある。
以下はゲームのソース直下で、`PBR` をそのディレクトリの絶対パス、`godot` を固定版の実行ファイルとして実行する。
対象は **その面専用の、通常の Texture2D として取り込む画像**。同じパスを使う全箇所に import 設定が効く。
`pbr.gd` はゲームの外から実行し、出力先には未使用の名前を選ぶ。

```sh
mkdir -p godot/art
godot --headless --path godot --import
godot --headless --path godot --script "$PBR/pbr.gd" --quit-after 10 -- \
  res://art/planks.tres albedo=res://assets/planks_color.png \
  normal_gl=res://assets/planks_normal.png orm=res://assets/planks_arm.png limit=256 albedo_limit=512
godot --headless --path godot --import
```

- 個別マップなら `orm=…` を `roughness=res://assets/stone_rough.png ao=res://assets/stone_ao.png` 等に置き換える。
- `limit` は import する最長辺の上限。未指定なら既存値を保つ。`albedo_limit` で地色の上限だけを変えられる。
  例では地色が最大 512 px、ほかは最大 256 px。元画像・UV は変えない。文字や木目が潰れるときは地色、光沢の境界が滲むときは粗さを優先する。
  複数面の取り込みをまとめられるが、設定変更後は再 import が必要。`pbr.gd: prepared`、終了コード、エラーログを確認する。
  `.import` の `mipmaps/generate`、`path.s3tc`、`path.etc2` と実ファイルを確認し、画像・`.import`・材質を一緒に残す。`.godot/` は含めない。
- 生成物は編集できる不透明な標準材質。シーンの該当面に設定する。1 枚の床なら `floor_mesh.material_override = preload("res://art/planks.tres")`。
  複数材質のモデルは面単位で指定する。法線の強さと `uv1_scale` は斜めから光を当てて決める。共有材質の変更が他の面に波及する点に注意する。

### 材質付きの GLB

単体の GLB なら、最初の `--import` で Godot が取り出した画像と `.import` を確認する。ミップマップがあっても GPU 用圧縮が有効とは限らない。
同じ手順の中央のコマンドを次に替え、最後に再度 `--import` する。

```sh
godot --headless --path godot --script "$PBR/pbr.gd" --quit-after 10 -- \
  --model res://assets/camera.glb limit=256 albedo_limit=512
```

- `--model` は各面の `StandardMaterial3D` が実際に参照する地色・法線・粗さ・金属度・AO の取り込み設定だけを変える。
  GLB・材質・係数は保ち、未使用の R を AO として追加しない。外部画像や、同じ画像に相反する指定があるときは停止する。
- 特定の面だけ変えたい場合は、参照先とチャンネルを調べ、最初の例の `res://art/planks.tres` を `--imports-only` に替えてその面の画像を指定する。
  この場合は材質を生成しないため、G が粗さ、B が金属度なら R が未使用の画像にも `orm` を使える。ガラスと本体が画像を共有していないか先に見る。
  再 import 後はゲーム全体の初期容量と、近づいたときの見え方を再確認する。

## 3. 光を作る

- **屋外**。出発点として `daylight.tscn` と `daylight.gd` を一緒に `godot/art/` にコピーし、場面に一つ置ける。
  既存の `WorldEnvironment`、太陽、カメラの環境上書きと二重にしない。空が拡散光と鏡面に映る。太陽の角度、空・地面の色、露出を基準の物体で合わせる。
  Sun の影の最大距離はシーンで実際に必要な範囲に絞る。起動時と `TokoyoQuality.changed` で距離・影を適用する。影が切れても主光と空は残る。
  このシーンは低画質と iOS ブラウザでは太陽の動的な影を切る。影なしの明るさは Daylight の `unshadowed_energy_scale` と
  `unshadowed_exposure_scale` で合わせる。どちらも 1 なら補正なし。設定はシーンで起動前に決める。
- **室内**。窓・照明器具など光源の位置と照らす面を揃える。発光材質だけでは周囲は明るくならない。
  壁や天井は、事前ベイク、または反射する面の近くの弱い影なし補助光で持ち上げる。必要な部屋だけ静的な `ReflectionProbe` を範囲に合わせ、箱形なら `box_projection` を試す。
  `UPDATE_ONCE` で静物を捉え、動く物を撮影対象から除く。1 メッシュに効くのは 2 個まで。金属が黒ければ映す環境を確認する。
- **固定の建物**。対応 GPU のあるエディターと重ならない UV2 を用意できれば `LightmapGI` を検討する。Kit の headless import や Web 上では焼けない。
  生成データ、アトラス、import 設定を揃え、新しい環境でのビルドと容量を確認する。無い場合は空、補助光、素材の AO、接地で組む。素材検索から HDRI は届かない。
- **足元**。材質の AO は他の物体の落とす影を含まない。平坦な面の重要な小物数点なら `contact.tscn` をコピーし、接地点の直上に水平に置く。
  X/Z の scale は影の全幅・奥行き（m）。斜面は面に沿わせ、浮遊中・段差の端では消す。焼いた影との二重掛け、半透明の重ね過ぎを避ける。

### 平らな地面に固定物の影を残す

晴天の机や広場など、太陽と物の位置が固定なら、動的な影が無いとき用に `bake_shadow.gd` で一枚にまとめられる。
次の例では、シーンの原点を中心に XZ 平面（Y = 0）の一辺 2 m に、`Daylight/Sun` の向きで `Props` 以下の可視メッシュの形を投影する。
パスはそのシーンのルートから指定する。制作時の `--import` 後に実行する。

```sh
godot --headless --path godot --script "$PBR/bake_shadow.gd" --quit-after 10 -- \
  res://set.tscn Daylight/Sun Props 2 res://art/cast.res
```

- 出力はミップマップ付き 512 px の影を持つ `PlaneMesh`。同じルート直下の `MeshInstance3D` の mesh に設定し、床の直上に置く。
  そのノードを Daylight の `baked_shadow` に指定すると、太陽の動的な影と自動で切り替わる。
- `_ready` で配置する物、動く物、ガラス、切り抜き、スキン変形、段差には使わない。対象は保存した Node3D 階層の不透明な固定物だけ。
  床自体は `Props` の外に置く。太陽や配置を変えたら新しい出力名で焼き直し、切り替えて古い影を外す。広すぎる範囲や視点の近い場所では解像度を確認する。

## 4. 見た目から直す

同じ構図の高・低画質と、近づく／横切る操作を [実画面の観察](../../game-playtest/references/visual-observation.md) で比較する。
暗部が潰れたら空と補助光、白飛びは主光と露出、凹凸が逆なら法線の向きと接線を先に見る。
ガラスが文字盤や顔を黒く覆ったら、その面だけ一度外して切り分ける。薄い透明材質や不透明な反射表現でも読めるか試す。
操作対象の輪郭・目印・足場を残し、動かしたときだけ出るちらつきや影の浮きを直す。
実画面とコンセプトの差、修正後の観察、未確認の端末を `design/playtest.md` に残す。
