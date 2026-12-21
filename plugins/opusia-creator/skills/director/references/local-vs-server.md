# 生成の実行先と Opusia への取り込み

**Managed Agent は Opusia のクラウド生成を使う。** 制作内容に合うモデルを選び、明示された
クレジット利用の制限と予算に従って進める。生成前に `get_project_directives` を読む。
ローカル生成 AI の実行と、画像・動画・音声ごとのローカル実行先の指定は、**デスクトップの ACP と
Opusia プラグイン**のセッションで適用する。

脚本・字コンテ・素材・採用状態・タイムラインは、どのセッションでも Opusia MCP で管理する。
**成果物は Opusia のタイムライン**で、手元のファイルではない。本編の組み立ては MCP の
タイムラインの道具だけで行い、書き出しは `render_composition` だけを使う。手元で最終の映像を
繋いだり書き出したりしない（ffmpeg で本編を結合する・`npx hyperframes render`・手元の MP4 を
渡して終える、はどれも禁止）。手元の加工は素材 1 つずつに限り、結果は登録してタイムラインへ置く。
外部で作成済みの素材の取り込みと、FFmpeg などによる素材加工も各セッションから行える。
既存素材は `get_asset_preview(asset_id).url`（署名 URL、1 時間）で取得する。

## 判断の軸（上から順に当てる）

| 問い | はい → |
|---|---|
| Managed Agent で生成するか | **Opusia のクラウド生成**。`get_model_capabilities` で用途に合うモデルと入力を確認する |
| ACP または Opusia プラグインで生成するか | **プロジェクト指定の経路**。ローカルで生成した素材は MCP へ登録する |
| 既存素材を ffmpeg / ImageMagick / 自分のコードで加工できるか | **手元**。落とす → 加工 → `register_upload(source_asset_id=元)` |
| Opusia のクラウド生成・レンダリングを使うか | **サーバー**（`generate_*` / `measure_music` / `render_composition`） |
| DB の整合を伴うか（確定・束ね・シーン / カット・スロット・系譜の自動配線） | **サーバー**（`set_*` / `bind_*` / `split_board_sheet` …） |
| 入力も出力も**テキスト**か（脚本・字コンテ・タイムラインの HTML・JSON） | **tool の引数で渡す**（`put_document` / `put_composition_bundle`）。ファイルにして上げない |
| 区間を「タイムラインで再生したい」だけか | **切らない**。`data-media-start` / `plan_footage_scenes` の区間で足りる |
| 生成クリップの音を「タイムラインで鳴らさない」だけか | **剥がさない**。`data-has-audio` を書かなければ消音される（`compositor` §2） |

クラウド生成は利用者に「Opusia のクラウド生成」と案内する。使ったモデル、結果、
クレジット、失敗時の対処を伝え、内部の接続先やリクエスト ID は回答に含めない。

## 手元でやるもの（例）

素材の結合・音の差し替え・変換・整音は `python3 <SKILL_DIR>/scripts/media.py <concat|remux|convert|loudnorm>`
（ffmpeg の引数を毎回組み立てない。`--dry-run` でコマンドだけ出る。ffmpeg が無ければ終了コード 3）。
`media.py probe` / `md5` は手元のファイルの確認用（上げた素材の実測は `get_asset` の `qc`）。

| 仕事 | やり方 | 戻し方 |
|---|---|---|
| 動画から**音だけ**取る / 音を差し替える | `ffmpeg -i v.mp4 -vn …` / `-i v.mp4 -i a.wav -map 0:v -map 1:a` | 同上（`params.type` は `extract` / `remux`） |
| **素材の結合**（1 素材として扱う曲・環境音を繋ぐ。**本編のカットを繋ぐのはタイムライン**） | `ffmpeg -f concat -safe 0 -i list.txt -c copy out` | `source_asset_id` は主素材、`params.sources` に残り |
| **変換**（m4a → wav、mov → mp4、png → jpg、解像度・fps） | `ffmpeg -i in … out` / `magick in -resize … out` | `params.type: "convert"` |
| 音の**整音**（音量正規化・フェード・無音のトリム） | `ffmpeg -af loudnorm` / `afade` / `silenceremove` | `params.type: "audio_edit"` |
| 画像の**切り抜き・リサイズ・合成・透過** | `magick in -crop … out` / `-composite` | `params.type: "crop"` / `"composite"` |
| **3D の演出**（物理・粒子・ジオメトリノード。Blender の `bpy`） | `uv run --python 3.13 --with bpy==5.3.0`（compositor の references/blender-by-hand.md。手元でもクラウドでも動く。速さは作業環境次第） | `params.type: "blender"`、`video/webm`（透過） |
| 字幕ファイル・簡単なタイトルカード | SRT を書く / `magick -size … label:…` | テキストは `put_document`、画像は `register_upload` |
| **登録済み素材を確かめる**（尺・fps・音の有無・黒・無音・音量・カット数） | 取り込みの実測値を使う | `get_asset` の `qc`（黒 / 凍結 / 無音の区間・LUFS・カットの開始秒）と `asset_versions[].meta`（寸法・fps・`has_audio`）を読む |

採用声の切り出し、トリム、環境音とのミックスは手元で処理できる。音だけを差し替える
場合はコンテナが対応していれば映像をストリームコピーする。`media.py remux` は短い方の尺で
終わるため、渡すミックスを先に映像尺に合わせる。書き出し後は元の映像と尺・フレーム数を
照合し、音声トラックの有無と内容も確かめる。編集に使う音素材と視聴用 MP4 を残す。
[FFmpeg のストリームコピー](https://ffmpeg.org/ffmpeg.html#Streamcopy) / [ffprobe のフレーム数計測](https://ffmpeg.org/ffprobe.html#Main-options)

戻すときの約束:

- `content_type` は中身と一致させる（`audio/wav` / `audio/mpeg` / `video/mp4` / `image/png` …）
- **元の素材から作ったら `source_asset_id` を渡す**（盤面で線が繋がる。渡さないと孤児になる）
- `name` は人が一覧で見る名前（`<元の名前> (00:07.4-00:22.2)` のように何をしたかが分かる形）
- 戻ってきた素材の尺・黒・無音が狙いどおりか `get_asset`（`qc`）で確かめてから使う
- 確かめたら**すぐタイムラインへ置く**（`place_asset_clip` / 変数の束縛）。登録だけで止めない

## サーバーに任せるもの（手元に落とさない）

| 仕事 | tool | 理由 |
|---|---|---|
| **Opusia での生成** | `generate_asset` / `generate_scene` | Managed Agent の生成経路。ACP / Opusia プラグインでもクラウド生成を選ぶ場合に使う |
| **Opusia での書き出し** | `render_composition` | `compositor` §2・§5 の手順で、デスクトップまたはクラウドへ投入する |
| **測る / 見る**（曲の地図、素材の内容） | `measure_music` / `get_asset_preview`（口合わせ・音の確認は誰もできない） | 計測のキャッシュと課金計測 |
| **文字起こし** | `generate_asset(task=speech_to_text)` | 同上 |
| 絵コンテの**コマ切り分け** | `split_board_sheet` | 切るだけでなく**カットへ束ねる**まで一体。手元で切ると束ねが残る |
| テイクの**カットの差し替え**（切り出し → `video_edit` → 差し戻し） | `extract_cut` / `replace_cut` | コマ単位の切り方・長いカットの分割・継ぎ目の溶かし・コマ数の保証が決まった手順。テイクを落とす往復も要らない（`cinematographer` の references/partial-edit.md） |
| 文書・タイムラインの HTML | `put_document` / `put_composition_bundle` | テキストは引数で渡す。ファイルで上げると変数の同期が走らない |
| 確定・束ね・除外・スロット | `set_*` / `bind_*` / `set_asset_excluded` | DB のトリガが整合を守る |
| 動画の**指定した秒のコマ**（検品・継ぎ目の最終フレーム） | `get_asset_frames`（負の秒は末尾から。素材にするなら `as_asset`） | 素材を落とさずに見られる。抜いたコマを次のカットの先頭フレームにできる |
| 曲・動画の**区間の切り出し**（何区間でも 1 回）・動画の**音を外す** | `slice_media`（`ranges` / `mute`） | 元を 1 回だけ落とし、区間ごとに素材と系譜を作る。手元で区間の数だけ往復しない |

## 人の指定（プロジェクトの取り決め）があるときは、それに従う

`get_project_directives` には「画像は手元の ComfyUI で作って。クレジットは使わないで」のように、
人が指定したことが人の言葉のまま入っている。次のスレッドや別のクライアントからも参照できる。
ローカル生成の行は、ACP または Opusia プラグインで作業するときに使う。

| 取り決め | やること |
|---|---|
| 画像は手元の ComfyUI（`renderer: comfyui`） | `generate_asset` / `generate_material_sheet` は**サーバが断る**。`start_local_generation({ renderer: "comfyui", … })` で描く（下の ComfyUI の節） |
| 画像は手元の Codex（`renderer: codex`） | `start_local_generation` で自分の `image_gen` に描かせる（下の Codex の節） |
| 動画・音声は手元の ComfyUI | 利用者の端末でモデルとワークフローを確認して回し、下の取り込み手順で戻す |
| 指定された手元の道具が**使えない**（接続・モデル・ノードなどの不足） | その生成工程を止め、理由を伝える。クレジットへの切り替えには人の指示が要る |
| 人が「今回はクレジットでいい」と言った | その言葉を `statement` に、`record_project_directive({ scope: "image", value: { route: "server" }, this_thread_only: true })` で記録してから、同じ呼び出しをやり直す（**その会話だけ**通る） |

- **記録するのは、人がはっきり指定したときだけ。** `statement` は人の言葉をそのまま引く（要約しない・
  推測で書かない）。記録したら会話で「こう記録した」と 1 行伝える。人はプロジェクト設定の一覧で取り消せる
- 人が「ずっとローカルで」と言えば `value: { route: "local", renderer: … }`（`this_thread_only: false`）。
  「もうローカルでなくていい」と言えば `revoke_project_directive`
- **人の取り決めを自分の判断で `server` に書き換えない**（人の許可なしにクレジットを使うことになる）
- `start_local_generation` / `complete_local_generation` は画像用。外部で生成した動画・音声は
  `register_upload` で取り込む。

## Codex の `image_gen` で画像を作る

ACP または Opusia プラグインの Codex セッションで、画像の実行先が Codex に指定されているか、
他の実行先の指定がない場合は、
1 枚もの・設定資料シート・グリッド絵コンテを **Codex 組み込みの `image_gen`** で描く。
デスクトップの ACP で ComfyUI がつながっている場合の既定は次節を参照。費用は利用者の Codex に
乗り、盤面・字コンテ・版面・系譜は Opusia に残る。

| 段 | やること |
|---|---|
| 受付 | `start_local_generation({ asset: <generate_asset と同じ指定> })` または `{ material_sheet: <generate_material_sheet と同じ指定> }`。返る `prompt` が**実際の本文**（字コンテ・版面の指示を前置き済み。書き写さない）、`image_size` が目標寸法、`references[].url` が参照画像、`upload` が置き場 |
| 参照を落とす | `references[].url` を `curl -L -o` で手元へ（1 時間で切れる）。`image_gen` の `referenced_image_paths` に渡す |
| 描く | `image_gen(prompt=<返った prompt そのまま + 寸法と向き>, referenced_image_paths=[...])`。`image_gen` に寸法の引数は無いので本文で伝える |
| 戻す | `$CODEX_HOME/generated_images/…` の PNG を `upload.curl` で PUT → `complete_local_generation(derivation_id, upload.storage_path, "image/png")`。着地・材料の線・会話への投稿はサーバ |
| 見て確定 | `get_asset_preview` → `bind_board_sheet` / `bind_material_sheet`（従来どおり） |
| やめる | `cancel_local_generation(derivation_id, reason)`。呼ばないと同じシーンの絵コンテを次に投げられない |

**サーバの生成（`generate_asset` / `generate_material_sheet`）は、Codex のスレッドでは断られる**
（画像を新しく描く仕事だけ。高画質化・背景除去・動画・音声・3D は今までどおり通る）。
断られたら、同じ指定を `start_local_generation` に渡す。`image_gen` で描けなかったときだけ
`cancel_local_generation` で閉じる —— **直近の画像生成がその cancel で終わっているとき、
次の 1 回に限って**サーバの生成が可能になる。実行先はプロジェクトの指定と人の指示に従う。

この受付経路は静止画用。動画・音声の実行先はセッションの種類とプロジェクトの指定を確認する。

## ローカルの ComfyUI が繋がっているときの画像は、ComfyUI で描く

デスクトップの ACP と Opusia プラグインでは、利用者の ComfyUI に **`comfy-mcp`** で接続できる。
ACP では最初のプロンプトの `<tool_note tool="comfyui">`、プラグインでは接続済みの MCP ツールを
確認する。利用者の GPU とモデルで動くので本サービスでは課金しない。ACP で画像の実行先に
指定がなく ComfyUI がつながっていれば **ComfyUI を優先**する。画像を Codex で作る指定があれば
前節の経路を使う。プラグインの既定は入口スキルに従う。

| 段 | やること |
|---|---|
| 受付 | `start_local_generation({ renderer: "comfyui", asset: <generate_asset と同じ指定> })` または `{ renderer: "comfyui", material_sheet: <generate_material_sheet と同じ指定> }`。返る `prompt` / `image_size` / `references[].url` / `upload` は Codex のときと同じ |
| 確かめる | `server_info` をセッションで 1 回（ComfyUI が起きているか、どの install か）。重い生成の前は `system_stats` で VRAM を見る |
| 描く（速い道） | `generate_image(prompt=<返った prompt そのまま + 寸法と向き>)`。既定テンプレートの text-to-image。参照画像が要らない 1 枚ものはこれで足りる |
| 描く（テンプレート） | 参照画像・特定のモデル・既定で出せない寸法が要るときは `search_templates` → `fetch_template` → `list_workflow_slots` → `set_workflow_slot`（プロンプト・寸法・seed）→ `run_workflow`。参照は `references[].url` を `curl -L -o` で手元へ落とし `upload_file` で ComfyUI の `input` に置く。長い生成は `run_workflow(wait=False)` → `job(action="wait")`。`fetch_template` の `local_check` / `validate_workflow` が通らないテンプレートは走らせない（足りない node は `workflow_deps` → `install_node` だが、第三者コードなので人に確認する） |
| 戻す | `fetch_outputs(prompt_id, out_dir=<作業フォルダ>)` で PNG を落とす → `upload.curl` で PUT → `complete_local_generation(derivation_id, upload.storage_path, "image/png")`。着地・材料の線・会話への投稿はサーバ |
| 見て確定 | `get_asset_preview` → `bind_board_sheet` / `bind_material_sheet`（従来どおり） |
| やめる | 描けない（モデルが無い・VRAM が足りない・テンプレートが通らない）なら `cancel_local_generation(derivation_id, reason)` で閉じる。代替先はプロジェクトの指定と人の指示に従う |

**パートナー API の課金（`partner_generate` / `confirm_spend`）は人に確認せずに使わない。**

## ローカルの動画・音声を取り込む

ローカル限定時は、文字起こしも含めて推論ノードごとに `/object_info` と実装を確認する。
`api_node: true`、外部サービスへの転送、実行先不明の処理は使わない。端末上で動く
モデルと接続済みの重みを確認できなければ、その処理を止めて理由を伝える。

1. **ACP または Opusia プラグインで生成する場合**は、利用者の端末の ComfyUI に接続できることを
   確かめる。インストール済みのモデル、参照入力を受けるノード、出力形式、ワークフローを確認して
   短いテイクを回す。参照音声ファイルを
   渡したら、ワークフロー上で実際に条件付けするノードへの接続を追う。参照元の文字起こしと
   新しく発話させる台詞は、対応する入力にそれぞれ渡す。
   [ComfyUI のサーバールート](https://docs.comfy.org/development/comfyui-server/comms_routes)
2. **完成済みのファイルを取り込む**ときは `create_upload_ticket` → 返った `curl` で PUT →
   `register_upload` → `get_asset_preview`。持ち込み素材はこの段から始める。
   登録後の実測は `get_asset` で確認する。派生素材は `source_asset_id` と、加工内容や開始・終了を
   `params` に渡す。元アセットのない生成は、モデル・設定・参照・採否の比較を制作記録に残す。
3. 既存の作業盤面に候補を並べる場合は `create_canvas_nodes` の `asset_id` で置く。動画は
   `set_scene_confirmed` で対象シーンに確定する。同じ素材から区間を採るなら
   `media_start_ms` と `media_end_ms` を両方渡す。すでに区間指定があるシーンで素材全体に
   切り替える場合も、新しい素材の両端を明示する。本編で意図した区間が再生されることを確認し、
   採用声は `audio-engineer` §3.6 に従って人物へ紐づける。
4. 本編では既存のシーンとレーンを使う。脚本・字コンテは `put_document`、シーンの配置と
   絵コンテの紐づけは `director` §0 の手順を使う。ローカルで書き出した場合も、編集可能な
   本編タイムラインは `put_composition_bundle` と変数の束ねで保存し、完成 MP4 は同じ
   プロジェクトに素材登録する。音声の配置、書き出し、完成ファイルの確認は `compositor` を参照。

### 『きつねの最終便』の比較記録

この作品では静止画を Codex の画像生成、動画・音声の推論を端末の ComfyUI に指定した。
澪は事前の参照声で抑揚が引っ張られたため、参照なしの MiniMax H3 の採用テイクから基準声を
採った。小狐が誤って口を動かす画外台詞は、台詞なし・環境音ありの映像に、基準声を参照した
日本語 Qwen 系 TTS のアクセント指定なしテイクを重ねた。最初の MP4 では登録済みの劇伴が
欠けていたため、劇伴を別レーンに置いて再書き出しした。モデル名と設定は当時の比較記録として参照する。

## してはいけないこと

- **画面を操作しない。** Computer Use・ブラウザ自動操作・スクリーンショットからのクリックで
  Opusia の UI を触らない。アプリにできることは全部 MCP tool にある。**tool が無い・落ちる
  ときは、その旨を人に報告して止まる**（UI を操作して代替しない）
- 人に「アップロードしてください」と頼まない（自分で `register_upload` で戻す）
- **手元に成果物を残したままターンを終えない。** 戻して、使う場所（確定・盤面・クリップ・フォルダ）へ
  置くまでが作業。手元のパスを成果物として報告しない → [delivery.md](delivery.md) §0.5
- 署名 URL を文書や HTML に焼かない（1 時間で切れる。素材は id で渡す）
