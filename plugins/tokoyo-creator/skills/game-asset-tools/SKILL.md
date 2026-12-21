---
name: game-asset-tools
description: ゲームの絵と音を用意する。CC0 のフリー素材の探し方と取り込み方、画像の作り方（内蔵の画像生成、無い環境では generate_image）、素材ツール（MCP）の使い方と予算、透過キャラクター・連番アニメ・アニメ付き 3D・効果音・BGM・動画の手順、自分で作った素材の登録（upload_asset）とGodotプロジェクトへの同梱、失敗したときの対処を扱う。画像・キャラクター・背景・モーション・効果音・BGM・3D モデルを用意するとき、素材ツールが使えるときに使う。assets, sprites, stock assets, CC0, sound effects, music, budget.
---

キャラ・機能アイテム・敵・仕掛けを変更したら `$game-playtest` の `references/development-preview.md` に従い、本編factoryを使う試験ケースを更新する。試験場のためだけの新規有料素材を作らず、共通の素材hashを両Artifactで再利用する。

# 絵と音の用意（画像生成 + 素材ツール）

**画像の作り方は環境で 2 通りある。** それ以外の規則はどちらでも同じ。

| 環境 | 画像の作り方 | できた PNG |
|---|---|---|
| **内蔵の画像生成がある** | 内蔵の画像生成で作る。**背景を透過できず、大きさの指定も効かない**（常に 1254px 四方前後・1〜2 MB）。画像の枠を使わない | `/workspace/generated_images/` に保存される |
| **内蔵の画像生成が無い**（手元のエージェントなど） | 素材ツール `generate_image(name, prompt, size, transparent)` で作る。透過は `transparent=true` で 1 回で済む。画像の枠を 1 回使う | 結果の `download_url` から取得する（§4） |

透過・3D・音は素材ツール（MCP）で作る。何を既存素材（CC0。§3.5）で済ませ、何を作るかは `$game-art-direction` §3 の判定表で決める。
**ツール一覧に素材ツール（`list_assets` など）が無いとき**は、絵はGodotのNode2D/Control/meshで描き、音はGodotのAudioStreamで合成する。

## 1. 最初にやること（ツールを呼ぶ前に）

**何をどの経路（素材・生成・描画・3D モデリング）で用意するかは `$game-art-direction` §3 の判定表で決め、`design/asset-manifest.md` に書いてから**ここの手順で作る。この節は取り寄せ方と枠の目安。

新規の素材制作・素材の変更では [references/efficient-production.md](references/efficient-production.md) を読む。
共有CLIの`asset-context`で現行素材のIDと実装参照を絞り、基準画像・原型・必要な差分を確定する。
再利用可能な加工には`asset-recipe`を使う。レシピの入力/設定/出力ハッシュで再利用を確認し、
キャラの色・装備だけの変更で原型・リグ・全モーションを作り直さない。
CLIは参照検索と決定的なローカル加工だけで、有料生成・台帳登録・品質検査は既存ツールで行う。

1. **必要な素材を`list_assets`で確認する。** 現行ソースと添付で対象が確定している継続編集は、
   対象の`asset_id`で`get_asset`を使い、無関係な一覧ページを毎回読み直さない。新規制作や不足素材の調達では
   種類とページを絞って`list_assets`を呼ぶ。前のターン（リミックス元を含む）で作った素材と、利用者が上げた素材
   （`source: user`）が並ぶ。**作り直さずに使う**。利用者の素材は§9 のとおり最優先。`kind` で種類を絞れる。
   足りない物だけを用意する。
2. **新しく必要な素材は、まず `search_stock_assets` で調査する**（§3.5）。主役・固有の敵も候補を調べるが、用途・外見・絵柄・必要な動作が合うものだけ取り込む。汎用人型を重要キャラへ無理に当てはめない。適合の判断は `$game-art-direction` §3 に従い、検索結果と採否の理由をmanifestへ書く。
3. **合う素材が無ければ、Blenderで簡単に必要な品質まで作れるか判断する。** 単純な小物・建物などは `$game-3d-studio` のモデリングを優先する。画像・音など対象外の工程は省く。造形が難しい、独自性や品質が不足するなどの理由があるものだけ生成AIを選び、理由をmanifestへ残す。必要なモデルに不足するリグ・動きは、対応する専用AIを利用してよい。
   以下は**生成AIを選んだ場合**の枠と費用の目安。有料生成は支払い元のクレジットを消費し、残高0以下で止まる。
   生成回数やジョブ・日次USDの追加上限はない。結果の `budget.remaining_calls` は上限がある種類だけを含み、
   キーが無い種類を「残り0回」と解釈しない。以下の枚数・本数は制限ではなく制作の目安（1 本のゲーム）:

   | 種類 | 使う枠 | 目安 |
   |---|---|---|
   | 背景・タイトル画 | 内蔵の画像生成（Platformの課金外）/ `generate_image`（実測トークンでクレジット消費） | 1〜3 枚 |
   | 透過キャラクター・アイテム | `upload_image` は原価ゼロ。`remove_background` / `generate_image(transparent=true)` はクレジット消費 | 主役 1 + 敵・アイテム 2〜4 |
   | 効果音 | クレジット | 4〜6 種（決定・ジャンプ・得点・ヒット・失敗・クリア） |
   | BGM | クレジット（1 分単位で課金） | 1 本（30 秒前後をループ） |
   | 3D モデル | クレジット（モデル・品質・リグ・アニメ指定で単価が変わる。**ツール一覧に `generate_model_3d` があるときだけ**） | 主役 1〜2 体 |
   | 人型のモーション | クレジット（1 回 $0.08） | 主役の動作 3〜6 種（待機・歩き・走り・跳び・攻撃・やられ） |

4. **図形・通常のUI文字・ボタン・パーティクル・弾・床のタイルは生成しない。** Godot の Node2D の描画・Control・`GPUParticles2D` / `CPUParticles2D` で作る方が速く、軽く、きれいで、
   画面の大きさにも追従できる。操作部とボタンはスターターの移動スティックと `TouchScreenButton`（`$game-controls`）。

タイトルロゴはこの通常UI文字の除外対象ではなく、独立した透過画像として生成・管理する。
`$game-listing` references/title-logo.md に従い、アイコン・カバー・スタート画面で同じ素材を再利用する。

## 2. 作り方

### 制作画面の素材一覧

新しいゲームでは`design/game-assets.json`を作る。以後の変更では実装と一緒に更新する。
利用者が選びたくなる自機/敵/背景/効果音/BGMなどを名前付きの対象として記録する。
ファイルを持たないコードのモデルや合成音も省かない。見えない内部の数式や補助関数は列挙しない。
コンセプトアート・設定画・参考画像も、実在する画像を同じ一覧に記録する。
`purposes`は`["game"]`（ゲーム素材）/`["reference"]`（制作資料）/`["game","reference"]`（兼用）。
省略した旧項目はゲーム素材。コンセプトを背景や掲載カバーにも使う場合は、同じIDの用途を増やす。
ゲーム素材として採用していない参考画像は制作資料だけにし、実モデルのプレビューに使わない。

```json
{"version":1,"items":[
  {"id":"player-plane","name":"自機","description":"プレイヤーが操縦する飛行機","kind":"model_3d","sources":[{"path":"godot/player/jet.gd","symbol":"build_mesh"}]},
  {"id":"launch-sound","name":"ミサイルの発射音","description":"発射時に鳴る音","kind":"audio","sources":[{"path":"godot/audio/launch_sound.gd"}]},
  {"id":"concept-key-art","name":"完成イメージ","description":"画風と構図の制作基準","kind":"image","purposes":["reference"],"sources":[{"path":"design/concept/key-art.png"}],"thumbnail_path":"design/concept/key-art.png"}
]}
```

- idは英数字/`_`/`-`で80文字まで。対象を直しても維持し、削除後に別の対象へ再利用しない。旧制作記録の行を移す場合は、行の名前のUTF-8 SHA256先頭24桁に`legacy-`を付けたIDを保つ。名前は一覧内で一意、100文字まで。
- kindは`model_3d`/`image`/`audio`。sourcesは実在する相対ファイルパス、symbolは任意の関数などの目印。
- `purposes`の要素は1〜2個で重複不可。設定画や参考画像には`reference`を指定する。
  既存の`design/concept/key-art`/`hero`/`title`/`map`を一覧へ移すときのIDはそれぞれ
  `concept-key-art`/`concept-hero`/`concept-title`/`concept-map`を維持する。PNGからWebPへ変えてもIDは同じ。
- 素材ツールのファイルを使う場合はその`asset_id`を添え、sourceには使っているコード/設定を指す。
- descriptionは利用者に伝わる用途（1000文字まで）。Storage/コード生成/ツール名/関数名は書かない。
- 最大500項目・256 KiB。一覧はソースでcommitし、`dist/`へコピーしない。Kitが形と参照先を検査する。
- 対象を選んだ発話は内部の入力で渡された安定IDから同じ対象を解決し、変更後もIDと参照先を保つ。名前だけが一致する別IDへ置き換えない。見つからない場合は推測しない。
- 制作資料の修正はその画像・設定を更新する。ゲームへの採用や関連モデルの変更も依頼されている場合は、
  資料を美術の基準にして実装を更新する。兼用の画像を変更したら、背景・カバーなど各用途での見え方を確認する。
- `thumbnail_path`は対象そのものの画像、または実モデルを撮影した実在する画像を指す。
  制作資料の画像はその画像を表示し、3Dモデルの実プレビューをコンセプト画像で代用しない。

以下は§1で生成・自作を選んだ場合の手順。ライブラリ取得は§3.5、モデリングは `$game-3d-studio` に従う。
手元に ImageMagick（`convert`）が無ければ、同じ縮小・切り抜きは同梱の Godot スクリプトで行う（GPU も import も要らない）:
`godot --headless -s <kit>/skills/game-asset-tools/assets/image.gd -- fit <元.png> <先.jpg|.png|.webp> --max 1024 [--quality 85]`
（長辺を max 以下に縮める）/ `-- cover <元> <先> --size 1600x1000`（覆うように縮めて中央を切り抜く）。成功すると `IMAGE_RESULT=` を出す。

| 作りたいもの | 手順 | 置き方 |
|---|---|---|
| 背景・タイトル画面 | 画像を作る（冒頭の表）→ `convert <PNG> -resize 1024x1024 -quality 85 godot/assets/bg.jpg` | JPEG。長辺 1024px 以下 |
| キャラクター・アイテム（透過） | 内蔵の画像生成なら §3 の手順。`generate_image` なら `transparent=true` で作って取得する（§4） | 透過 PNG。長辺 512px 以下 |
| 効果音 | **まず無料素材を探す**（`search_stock_assets` の `kind: audio`。約 3,000 本の CC0）。合うものが無いときだけ `generate_sound_effect(name, prompt, duration_sec)`。短く具体的に（「軽いジャンプ音、上がる音程、0.3 秒」） | MP3。0.5〜2 秒 |
| BGM | **まず無料素材を探す**（`search_stock_assets` の `kind: audio` で `boss battle` `town` `dungeon ambience` `chiptune` など。戦闘・街・環境音の CC0 の曲がある）。合うものが無いときだけ `generate_music(name, prompt, duration_sec=30)`。雰囲気・テンポ・楽器を書き「ループしやすい」と添える | MP3。ループ再生 |
| セリフ・ナレーション・掛け声 | `generate_voice(name, prompt, speed=1, pitch=0)`。prompt に**誰が（性別・年齢・性格）・どの言語で・どんな感情と速さで・何を言うか**を一緒に書き、言う文は「:」のあとに一字一句そのまま入れる（「落ち着いた低い声の男性が日本語で静かに: 行こう、みんな。」）。複数人の掛け合いも 1 本で作れる。同じキャラの声は毎回同じ人物の説明を入れて揃える。BGM・効果音は上の行（`generate_music` / `generate_sound_effect`） | MP3。1 本は短く（数秒〜20 秒）。長い台詞は分ける |
| 3D モデル | 透過した元画像の `asset_id`（§3 の結果、または `generate_image(transparent=true)` の結果）で `generate_model_3d(name, asset_id, polycount="low")`。**数分かかる** | GLB を `godot/` の下に置いて import する（`$game-3d-and-bundles`） |
| 人型のモーション | フリー素材のアニメ付きキャラ（§3.5）とプリセットに無い**一発もの**（固有の攻撃・技・感情）だけ `generate_motion(name, prompt, duration_sec)`。prompt は英語 60 語以内で、体の部位と動きを具体的に（「A person swings a sword overhead, then steps back.」）。ループ・その場の動き・人型以外は苦手なので使わない（`$game-motion` references/3d-animation.md §1） | **FBX のままゲームに入れない。** `$game-3d-studio` §4.3.1 でキャラの骨格にリターゲットし、キャラの GLB にクリップとして入れる |
| 自分で作った音・GLB | ほかのファイルと同じく commit する（Git LFS に入り、次のターンにも残る）。他のターン・リミックスで使い回すなら `upload_asset(name, kind)` でも台帳に載せる（§4） | `godot/` の下 |

- 生成したままの PNG（1 枚 1〜2 MB）を `godot/` に入れない。必ず縮小する（PCK は 64 MiB まで）。
- 同じキャラクターの色・表情・装備違いは、承認済み原型/基準画像を入力して編集・派生する。
  同じ指示文だけで同一キャラになると扱わない。色や寸法だけなら決定的な加工を先に評価する。
- 絵柄はゲーム全体でそろえる（最初に「ドット絵 / フラットなイラスト / 水彩」などを決め、毎回の指示に入れる）。
- **画像に文字を入れない**（指示に「文字・ロゴ・数字を描かない」と書く）。看板やボタンの文字は Godot の `Label` / `RichTextLabel` で描く（`$game-ux` §3）。
- 効果音は最低限「押す / 良い / 悪い」の 3 種類をそろえる（`$game-ux` references/feedback.md §6）。

### 2.1 画像からの3Dとモーション

3Dモデルを調達/生成する時は `$game-3d-studio` references/model-quality.md を先に読む。
全身/手足の分離/均等な照明と基準画像を確認し、形状・表面・関節変形・動作・負荷を分けて仕上げる。
Smart Topologyや複数視点等を公式サイトで見つけても、現行ツールに未提供の引数を送らない。

`generate_model_3d` は `model="meshy"`, `quality="high"` が既定。Meshy 7.1 の4k形状とPBRを生成してゲーム用にリメッシュする。暫定の標準はリグとアニメを同じAPIで指定できる点で選んだもので、モデル間の精度比較結果ではない。

| モデル | `standard` | `high` | 用途 |
|---|---|---|---|
| `meshy` | $1.20 | $1.20 | 動く人型の標準。リグ +$0.20、アニメ +$0.12 |
| `tripo` | $1.10 | $1.30 | Tripo P2のPBR。highはextremeテクスチャ |
| `hi3d` | $2.10 | $9.10 | Hi3D v3の精細な原型。highは2048master |

価格はテクスチャ・PBR付き1体のfal原価（2026-10-04確認）。既存の換算率でクレジットを消費する。`polycount="low"` は5,000、`medium` は15,000面の目標（Meshy/Tripo）。Hi3DはAPIの最小100,000面制約があるのでlow=100,000 / medium=300,000面で受け取り、Blenderでゲーム用に減らす。

- 動く人型は `rig=true`, `pose="t-pose"`。全身と手足が見える入力画像を用意する。Meshyの自動リグは人型用。
- Meshyの定義済みアニメは `rig=true, animation_action_id=<ID>`。0（Idle）も有効。IDは [公式カタログ](https://docs.meshy.ai/en/api/animation-library) で確認し、番号を推測しない。取得するGLBはアニメ付き、リグだけならリグ付き。
- 人型以外（四足・鳥・魚・蛇・多脚）は生成時に `rig=false`。形を作ったら `$game-3d-studio` references/non-humanoid.mdで専用AIのリグ・モーションを優先し、未対応の動きをBlenderで補い、アニメ付きGLBまで仕上げる。人型用 `generate_motion` は動物へ流用しない。Tripo / Hi3Dにも `rig`, `pose`, `animation_action_id` は指定しない。
- 高精細GLBは台帳で最大256 MiBまで受け取れるが、ゲームへの配置前に `$game-3d-studio` で軽量化し、実機の描画を確認する。

## 3. 透過キャラクターの手順（内蔵の画像生成のとき）

1. 内蔵の画像生成で、キャラクターを**単色の背景**（白か緑）で 1 枚作る。全身が枠に収まり、影を落とさない構図で。
2. `upload_image(name, description)` を呼び、返った `upload_url` へアップロードする（`description` に
   「主人公の立ち絵・右向き」のように何の画像かを書く。次のターンの `list_assets` で手掛かりになる）:
   `curl -fsS -X PUT -F 'file=@/workspace/generated_images/<ファイル名>.png;type=image/png' '<upload_url>'`
3. **アップロードが終わってから**、その `asset_id` で `remove_background` を呼ぶ
   （先に呼ぶと `ASSET_NOT_READY`）。
4. 結果の `download_url` を取得する: `curl -fsSL -o /tmp/hero.png '<download_url>'`
   （URL は 10 分で失効する。切れたら `get_asset(asset_id)` で取り直す）。
5. 縮小して置く: `convert /tmp/hero.png -resize 512x512 godot/assets/hero.png`

### 3.1 連番アニメを作る（素材に無い主役の歩き・攻撃など）

詳しい手順（キー姿勢の頼み方・コマ数・足の取り違え・ドット化・カットアウト）は `$game-motion` references/sprite-2d.md。

1. 1 回の生成で **1 列に並んだ N コマ（4〜8）** を作る。指示に「同じ大きさの枠が横に N 個、各枠に同じキャラクター、
   足元は同じ高さ、枠の間は無地、単色の背景、影なし」と、主役の設定画（`hero.png`）に合わせる特徴を書く。
   画像の参照入力が要るときは `generate_image` ではなく、登録済みの設定画の素材に `edit_image` を使う（`generate_image` は参照画像を受け取らない）。
2. §3 の 2.〜4. で背景を抜いて取得する。
3. コマをそろえる: `$game-motion` の `sprites.gd frames <画像> --grid Nx1 --height <背の高さ> --out <シート>` で、全コマを同じ倍率にし、
   足元を 1 本の線にそろえる。`*.check.png` と警告（大きさのずれ・空のコマ・背景色の縁）を見て、悪いコマは作り直す。
   ドット絵なら最後に `sprites.gd pixel` をシート全体に 1 回かける。
4. 上の「連番フレーム」と同じく `AtlasTexture` の `region` で切り出して `SpriteFrames` に並べる。

## 3.5 フリー素材（CC0）を探して取り込む

`search_stock_assets(kind, query)` で探し、合うものを `import_stock_asset(name, stock_id)` で取り込む。
取り込んだ素材は生成した素材と同じ扱いになる（`download_url` を取得する・`list_assets` に出る・リミックス先に残る）。

| kind | 何がある | 探す語の例 |
|---|---|---|
| `image` | 2D のキャラ・敵・アイテム・タイル・背景の部品・UI・アイコン。**歩き・ジャンプ・攻撃の連番フレーム** | `platformer player walk` / `enemy walking` / `coin` / `tile grass` / `button` |
| `audio` | 効果音（打撃・足音・UI・レトロ・カジノ・RPG）、ジングル、ボイス、Superpowers / Ninja Adventure の BGM | `jump` / `footstep` / `click` / `coin` / `jingles` / `laser` / `music` |
| `model_3d` | Poly Haven の写実的な小物・家具、低ポリの 3D キット（建物・乗り物・武器・自然）、**アニメ付きのキャラクター**（idle / walk / sprint / jump / attack…）、人型のアニメ集 | `character` / `blocky character` / `car` / `tree` / `animation library` / `binoculars` |

- **語は英語で短く**（素材の名前が英語）。1 つ目で見つからなければ語を変えて 2〜3 回まで。
  索引にあるのはファイル名・パック名・分類の語だけで、曲調・テンポ・用途（「勝利」「落ち着いた」）は無い。`win` や `calm` ではなく `jingles` / `music` / パック名で探し、候補の `pack` と `name` から選ぶ。
- **PBR テクスチャも `image`**。Poly Haven / ambientCG を `wood color` / `stone roughness` / `brick normal` 等で探す。同じ供給元・`pack` の map を揃える。写実なら §8 の Godot import を使う。一部の大きい原本は512pxへ縮小されるので、取り込み結果の寸法を使う。
- 供給元は Kenney、既存固定版 Quaternius UAL、Superpowers、KayKit（Prototype Bits・Adventurers・Skeletons・Dungeon Remastered・Medieval Hexagon・City Builder・Furniture・Halloween・Restaurant・Space Base・Character Animations。すべて CC0）、Poly Haven、ambientCG、OpenGameArt（CC0 の効果音・音楽 140 パック約 2,300 本。`kind: audio` で `retro jump`・`sword`・`monster growl`・`battle theme`・`town`・`dark ambience` などを探す。zip の中の 1 本だけを取り込み時に取り出す）。人型キャラのモーションは `$game-motion` references/motion-library.md。検索は索引だけを読み、素材原本は取り込み時に取得する。HDRI・字体・SVG・CC BY の素材はこの経路にはまだ含まれない。
- 結果は良く合う順。`pack`（パック名）が同じものは絵柄がそろっている。続きは `next_cursor` を渡す。
- **連番フレーム**（`playerBlue_walk1` … `playerBlue_walk5`）は、同じ大きさのフレームが並ぶフォルダなら下のタイルと同じく
  **フォルダで 1 回**取り込む（返る `tileset.files` がファイル名ごとのシート上の [列, 行]）。1 枚ずつ取り込むと 1 枚で `stock` 枠を 1 回使う。
  `godot/assets/` に置いて `SpriteFrames` のアニメーション（8〜12 fps）に並べ、`AnimatedSprite2D` で再生する
  （フレームごとに `AtlasTexture` の `region` でシートを切り出し、`SpriteFrames.add_frame()` で足す。エディタで作った `.tres` でもよい）。

- **タイル（マップチップ）はフォルダで 1 回**: `stock_id` のファイル名を除いたフォルダ（末尾 `/`。例 `kenney:2d/Pixel Platformer/Tiles/`）を
  渡すと、直下の同じ大きさのタイルを名前順に 1 枚のシートにして取り込み、`tileset`（タイルの大きさ・列数・ファイル名ごとの [列, 行]）を返す。
  `stock` 枠は 1 回。Kenney の元のシートと同じ並びにしたいときは `columns` を指定する（Pixel Platformer は 20）。
  タイルを 1 枚ずつ取り込まない。取り込んだシートは `$game-level-design` references/tilemaps.md の `sheet` → `tileset` → `paint` で使う。
- **3D キット（壁・床・柵の部品）もフォルダで 1 回**: 画像が無く 3D のモデルが並ぶフォルダ（例 `kenney:3d/castle/`）を渡すと、
  部品ごとに 1 つのノード（名前はファイル名）にまとめた 1 つの GLB を取り込み、`kit`（ファイル名→ノード名、外した物）を返す。
  動きや骨のあるモデル（キャラ・開く宝箱）は外れるので 1 つずつ取り込む。GLB は `godot/kit/` に置き、`tiles.gd meshlib` で部品の一覧にする（tilemaps.md §6）。

- **3Dは結果の`animations`**をGodotのAnimationPlayer/AnimationTreeで再生する。
  GLBをimportしてシーンへ配置し、実際のクリップ名を確認する。終了時はシーンと保持したResource参照を解放する。
  Web/nativeの本編でループ・変形・接地を確認する（`$game-3d-and-bundles`）。

  人型のアニメ集（`universal-animation-library`）は同じ骨格のモデル用。別のモデルに当てるなら
  `$game-3d-studio` で Blender 上でリターゲットして、対象モデルの GLB にクリップを含める。
- 画像は PNG、音は MP3（元が OGG でも変換済み）、3D はテクスチャを埋め込んだ 1 つの GLB で届く。
- 素材はどれも CC0（クレジット表記は不要。ゲームのページに Platform が出典をまとめて表示する）。
- 3D の生成・フリー素材の取り込みは利用可能。取り込みは `stock`、自分で作った GLB は `upload` の件数枠を使う（§4）。

## 4. 取得と登録

- 結果の `download_url` は `curl -fsSL -o godot/<suggested_path> '<download_url>'` で取得する（`suggested_path` は `assets/…`。
  Godot プロジェクトの `godot/` の下に置く）。
- コードからは **`preload("res://assets/hero.png")`**（または `load()` / `ResourceLoader`）で読む。Godot の import と export で PCK に入る。
  URL で素材を読む経路は無い。
- 自分で作った音（MP3）・3D（GLB）・動画（MP4）は **`upload_asset(name, kind)`**（`kind` は `audio` / `model_3d` / `video`）で登録する。
  返った `upload_url` に `curl -fsS -X PUT -F 'file=@<パス>;type=audio/mpeg' '<upload_url>'`
  （GLB は `type=model/gltf-binary`、動画は `type=video/mp4`）でアップロードし、`get_asset` を呼ぶと確定する。
  **1 つ 256 MiB まで**。持ち込みの枠（`upload`）を 1 回使い、生成の枠は減らない。
- **ゲームに入る素材はすべて PCK に入る**（1 つ 64 MiB まで。台帳から後で取り寄せる経路は無い）。大きい音・3D・動画は
  圧縮・短縮・解像度で収めてから `godot/` に置く（`$game-3d-and-bundles`）。
- 素材の保存量はアカウントで 20 GiB まで（超えると `STORAGE_QUOTA_EXCEEDED`）。同じ物を何度も上げない。

## 5. 待ち時間

- ツールの処理は数秒〜数分かかる（3D と BGM が長い）。**素材を待つ間もコードは書ける**:
  先に仮の絵（色付きの四角・円）でゲームを動かし、素材が揃ったら差し替える。
- `PROVIDER_TIMEOUT` は「まだ終わっていない」。他の作業を進めてから、同じ `asset_id` で `get_asset` を呼ぶ。

## 6. 失敗したとき

| エラー | 意味 | すること |
|---|---|---|
| `BUDGET_EXCEEDED` | その種類の枠（取り込みなら `stock`、持ち込みなら `upload` の枠）を使い切った | 取り込み枠が尽きたら既存素材の再利用・モデリングの適否を判断し、必要なら生成を選ぶ。残高不足では描画・合成で要件を満たせるか判断する。やり直さない |
| `STORAGE_QUOTA_EXCEEDED` | ゲームの持ち主の素材が 20 GiB を超えた | 新しく上げない。`list_assets` の既存の素材を使うか、描画・合成で作る。`notes` に 1 行書く（利用者が素材の画面で消せる） |
| `INSUFFICIENT_CREDITS` | 利用者のクレジットが尽きた（どのツールも使えない） | 以後ツールを呼ばない。手元の素材と描画・合成だけで、いまの状態をすぐ完成させる |
| `CONTENT_BLOCKED` | 内容で断られた | 表現を変えて 1 回だけやり直す。だめなら描画で作る |
| `ASSET_NOT_READY` | アップロードがまだ届いていない | アップロードの `curl` が成功したか確かめてから呼び直す |
| `ASSET_NOT_UPLOADED` / `INVALID_UPLOAD` | アップロードされていない / PNG ではない | `upload_image` からやり直す（PNG を送る） |
| `PROVIDER_TIMEOUT` | 処理に時間がかかっている | §5。`get_asset` で受け取る |
| `PROVIDER_FAILED` | 生成に失敗した | 1 回だけやり直す。だめなら描画・合成で作る |
| `ASSET_TOO_LARGE` | ファイルが大きすぎる | 縮小・短くしてからアップロードする |
| `TOOL_NOT_ALLOWED` | このターンでは使えないツール | 使わない（描画・合成で作る） |
| `TEXTURE_SOURCE_UNSUPPORTED` | `convert_texture` の元が PNG / JPEG ではない（WebP など） | PNG の素材（`upload_image` したもの）を渡す |
| `CONVERSION_FAILED` | KTX2 に変換できなかった / フリー素材の音を MP3 にできなかった | 1 回だけやり直す。だめならその画像は PNG のまま 2D で使う。音は別の素材を探す |
| `ASSET_NOT_FOUND`（`import_stock_asset`） | その `stock_id` が無い | `search_stock_assets` の結果の `stock_id` をそのまま渡す |
| `STUDIO_BUSY`（`run_3d_script`） | このジョブの 3D スタジオが別のスクリプトを動かしている | 前の実行を `get_3d_run` で受け取ってから呼ぶ（`$game-3d-studio`） |

**素材が 1 つ手に入らなくてもゲームは完成させる。** 素材は見た目を良くするもので、遊べることが先。

## 7. 音の鳴らし方（素材の使い方）

- 音は `godot/` に置いて `preload()` した `AudioStream` を `AudioStreamPlayer`（2D/3D なら `AudioStreamPlayer2D` / `3D`）で鳴らす。
  Web では最初の操作まで音が出ない（`$game-controls`）。
- 効果音のプレイヤーは使い回す（鳴らすたびにノードやストリームを作らない）。同時に重なる音は `max_polyphony` で受ける。
- BGM はループを有効にして import する（MP3 / Ogg の import 設定の `loop`）。音量は効果音より小さく（-6〜-10 dB）。
- 効果音と BGM は**別の Audio バス**に通す。ミュートの持ち方（まとめて / 個別）と Store（`TokoyoApp.save`）への保存は `$game-ux` §7。
  実装の決まりは `$game-godot` references/best-practices.md の「Audio」。
- Artifact の上限（`<kit>/profile/instructions.md` §2）とメモリ（`$game-3d-and-bundles` §3）に素材も入る。

## 8. 3D のテクスチャ

**写実・複数の PBR マップ**は [Godot の圧縮 import と材質作成](../game-art-direction/references/photoreal.md) を使う。
PNG は制作の原本。固定版 Godot でミップマップと PC・モバイル用の圧縮テクスチャを作って PCK に入れる。
`arm` / ORM、粗さ、金属度、AO を `convert_texture` の色や法線モードに渡さない。色を塗り替える処理の対象にも含めない。
使用中の画像の `.import` を残す。Web では [実際の書き出し](../game-3d-and-bundles/references/web-rendering.md) で容量と画面を確かめる。

**単独の色・法線を KTX2 にする場合**は次の手順を使う。元画像と変換後を二重に配布しない。

1. 元の画像を素材にする（内蔵の画像生成の PNG なら `upload_image` → アップロード。§3 の 2.）。
2. `convert_texture(name, asset_id, mode, mipmaps)` を呼ぶ。色のテクスチャは `mode: "color"`（既定）、
   法線マップは `mode: "normal"`。3D の面に貼るものは `mipmaps: true`（既定）、画面に等倍で出すだけなら `false`。
3. 結果の `download_url` を `suggested_path`（`assets/<name>.ktx2`）に取得し、Godot固定版のimportで読み込む。未対応の圧縮形式を仮定せず、必要なら元画像を使う。

- 画像の枠を 1 回使う（費用はかからない）。WebP の素材は変換できない。
- 2D のスプライト・UI の画像は PNG / WebP のままでよい（`Sprite2D` / `TextureRect` で描くもの）。

## 9. 利用者の素材（`source: user`）と「添付された素材」

利用者は自分の画像・音・3D・動画を素材として上げられる。`list_assets` / `get_asset` の結果の
`source` が `user` の素材がそれで、`description` は利用者の覚え書き（用途の手掛かり）。
発話に素材を添付すると、メッセージの後ろに「添付された素材」の一覧（`asset_id`・名前・種類・大きさ・寸法・長さ・説明）が付き、
**画像はそのまま、動画は等間隔 6 コマのコマ割り画像**（左上から右へ、上段から下段へ時刻順。各コマの左下に時刻）として
同じメッセージに添えられる。一覧に URL は無い。ファイルが要るときは `get_asset(asset_id)` で取る。

- **利用者の素材を最優先で使う。** 指示に別の言及が無ければ、同じ物を生成しない。
- **使い方は発話の指示に従う。**

  | 発話の指示 | すること |
  |---|---|
  | ゲームの中で使う・表示する・流す（「この画像を主人公に」「この動画をオープニングで流して」） | 画像は `get_asset` で取得し、§2 のとおり縮小して `godot/assets/` に同梱する。音・3D も `godot/` に同梱する（PCK の 64 MiB に収まるよう縮める。§4） |
  | 参考・雰囲気・「こういう動きで」「この感じの絵柄で」 | 添えられた画像（動画はコマ割り）を見て、絵柄・色・動き・間を真似て作る。**ファイルは同梱しない** |
  | 何も言っていない | 画像・音・3D はゲームで使う。**動画は参考として扱う**（同梱しない） |

- **動画をゲームで流すとき**: Godot が再生できるのは Ogg Theora（`.ogv`）。`get_asset` で MP4 を取得し、
  `ffmpeg -i opening.mp4 -c:v libtheora -q:v 6 -c:a libvorbis godot/assets/opening.ogv` のように変換・縮小してから同梱し、
  `VideoStreamPlayer` で再生する（PCK の 64 MiB に収める。短く・解像度を下げる）。Web と組み込み native の両方で
  再生できたことを実際に確かめるまで「対応済み」と書かない。変換できない・収まらないときは、コマ割りを参考にした
  静止画の演出に替え、`notes` に書く。
  結果の `duration_ms` と `width` / `height` で長さと縦横比が分かる（読み込み前に枠を決められる）。
- 利用者が上げられる形式: 画像 PNG / JPEG / WebP（4 MiB）、音 MP3・3D GLB（256 MiB）、動画 MP4（H.264・3 分・256 MiB）。
- 利用者の素材は予算を使わない（`get_asset` は何度呼んでもよい）。

専用AI優先: 非人型は形の生成後に`rig_model_3d`→`animate_model_3d`を使い、未対応の体型・動作のみBlenderで補う。対応presetとキー未設定時の経路はgame-3d-studio/references/non-humanoid.mdを参照。
