---
name: audio-engineer
description: >-
  BGM・効果音・ナレーション・文字起こしの担当。generate_asset の text_to_music /
  text_to_sound_effect / 読み上げ / 文字起こしを使い、get_asset_preview で聴いて
  使わないものは set_asset_excluded で外す。尺を映像に合わせる考え方（先に映像の尺を確定して
  から音を作る）、シリーズで音を使い回すためのスロット化、タイムラインの音声変数へ
  束ねるまでの受け渡しを扱う。「BGM を付けて」「効果音」「ナレーションを入れて」
  「音楽を作って」「セリフを読み上げて」「文字起こしして」といった依頼で使う。
  音をどう使うと映像が良くなるか（BGM の入れどころ、無音、J カット / L カット、
  環境音、音量の優先順位、生成動画に付いてくる音の扱い）は
  references/sound-design.md にある。
  タイムラインへの配置と書き出しは compositor。
  MV の曲の地図（measure_music → あなたが名付けて分割 → write_music_map）と、歌唱カットに渡す区間の音
  （slice_media）、音の確認を人に渡す扱いも持つ。
---

# 音（BGM・効果音・ナレーション）

## 1. 順番: 映像の尺が先

本編の尺に合わせる音は**映像の尺が確定してから**作る。先に作ると、リテイクで尺が
変わるたびに作り直しになる。繰り返し出る人物の基準声は、本編生成前に §3.6 で確かめる。

```
cinematographer が set_scene_confirmed まで終える
  → 尺が確定する
  → ここで BGM / SE を作る
```

例外は、**音に映像を合わせる**と決めた場合（音楽 PV 等）。その場合は先に音を確定し、
`cinematographer` にその尺を渡す。どちらでやるかを**先に決める**（後から入れ替えない）。

## 2. 手順

```
1. list_model_catalog(task, modality)     # 使えるモデルを見る
2. get_model_capabilities(model, task)    # ★ 引数を推測で埋めない
3. create_canvas_nodes(...)               # ★ 音も盤面の上で作る（§2.5）。座標は書かない
4. generate_asset({ ..., canvas_node_id })  # → derivation_id
5. get_generation_status(derivation_id)
6. get_asset_preview(asset_id)            # ★ 必ず聴く
7. set_asset_excluded(asset_id, True)     # 使わないものだけ外す（削除ではない。
                                          #   人が撤回したら False で戻す）
```

Opusia で音を生成する場合は、カタログで音楽・効果音・読み上げ・文字起こしのタスクを引く。
手元の ComfyUI が指定されている場合は、ACP または Opusia プラグインで作って戻す。
生成経路と素材登録は `director` の `references/local-vs-server.md` を参照する。

## 2.5 音も盤面の上で作る

**盤面は画のためのものではない。** BGM・効果音・ナレーションはメディアなので、
画像や動画と同じく盤面のノード宛てに作る（`audio` の空ノードを置く）。

**盤面はその 1 曲・1 音を決めるための作業台**なので、**成果物ごとに 1 枚**立てる
（「BGM」という箱にメインテーマと戦闘曲と足音を並べない。確定枠は 1 つしか無い）。

```
create_canvas({ name: "メインテーマ",                   # ← 成果物の名前。分類名にしない
                purpose: "本編のメインテーマを 1 曲決める",
                expected_media_type: "audio" })
create_canvas_nodes({ canvas_id, nodes: [{ media_type: "audio" }] })  # 座標は省く
generate_asset({ ..., canvas_node_id })                # そのノードへ描画される
```

盤面を通さないと、**候補を並べて聴き比べられない**（BGM も効果音も 1 発では
決まらないので、ここが一番効く）。加えて、生成物が「素材一覧に増えた 1 件」に
なってユーザーから何がどこで作られたのか追えず、リロードすると生成中のノードが
失われる。`text_to_music` / `text_to_speech` / `text_to_sound_effect` は
素材を取らないので tool は省くことを許すが、**聴き比べが要る以上ここでは置く**
（文字起こしのように音から作るものは、そもそも盤面の外では投げられない）。

採否は `set_canvas_node_disposition`（shortlist / trash）で仕分け、
採用は `set_canvas_confirmed`。盤面の作法は `director` が正本。

**文字起こしも盤面の上。** 音という素材から作るものなので、`document` の
空ノード宛てに投げる（Web の ＋ でも同じ 4 種の 1 つ）。出来た文書は
字幕や編集の**材料**として `context` で次の生成へ渡す —— 材料であることと、
どの音から起こしたかが盤面に残ることは両立する。
盤面に置かず、そのまま文書として扱う。

## 3. 使い回すものはスロットに入れる

シリーズを通して使うもの（メインテーマ、キャラのボイス設定、決め効果音）は
`create_slot` / `set_slot_asset` でスロットに確定する。キーの例:

```
audio.theme.main
audio.se.<動作>
voice.<キャラの key>.<感情>
```

**`<キャラの key>` は `characters.key` と同じもの**（`character.<key>.*` の立ち絵と
同じ人物を指す）。発話の `character_id` を `list_characters` の人物 ID と照合し、
返った人物のキーで声スロットを引く。

## 3.4 固有名詞の読みは用語集が正本

`glossary.v1`（`{terms: [{term, reading}]}`）に書いた読みは、**`text_to_speech` の本文に
自動で当たる**（投げる前にサーバが用語を読みに置き換える）。誤読は聞くまで気づけず、
直すには生成し直すしかないので、**読み上げの前に用語集を書く**。台詞の表記自体は変わらない。

## 3.5 台詞を読み上げるとき（TTS）

台詞は `cut_lines`（誰が何を喋るか）にある。`list_cuts(scene_id)` が発話ごと返す。

**読み上げ（`text_to_speech`）で作るのは次の 2 つだけ。**

- **ナレーション**（画面に人がいない語り。`speaker_label`）
- **そのカットの動画に映らないキャラの台詞**（画面外の声・電話の向こう・回想の語り）

**画面に映って喋るキャラの台詞は読み上げで作らない。** 動画モデルが口の動きと一緒に
音声を作る（音声付きの生成。Kling 4 なら `voice_ids`、音声参照を受けるモデルなら
`reference_audio`）。ここを読み上げで作ると、口の動きと声がずれる。
**例外は動画モデルを使わないシーン**（静止画の差分やパペットで口を動かすシーン）。口は
後から声に合わせる（compositor の references/motion-scene.md §3）ので、画面の台詞も読み上げで作る。

**声の出どころは 2 つに分ける。**

| カット | 声 | やってはいけないこと |
|---|---|---|
| **動画のカット**（動画モデルで撮る） | **動画モデルが映像と一緒に作った声**をそのまま使う（Kling 4 は `voice_ids`。声は最初のシーンの動画から登録する §3.6） | 動画の声を読み上げで差し替える・重ねる（口と声がずれ、声も 2 種類になる）。声を直したいなら**動画を撮り直す** |
| **声だけ**（画外の台詞・ナレーション・パペット / 静止画のシーン・掛け合い） | **`seed-audio-1.5` が既定**。`speakers` に喋るキャラを並べる | 参照音声を `media` に手で入れる（順番違い・渡し忘れは「別の声」として黙って壊れる） |

`speakers` に喋るキャラの id を**登場順**に並べると、サーバが各キャラの基準の声
（`voice_ref_asset_id`）を同じ順で参照音声に入れ、プロンプトの頭に「熊田課長 = 参照音声1」と
話し方の既定（`voice_style`）を書く。**毎回同じ参照・同じ描写が入るので、テイクをまたいでも声が揃う。**
声の無いキャラは断られる（先に §3.6 で声を決める）。`prompt` には台詞と演技だけを書き、
声の説明（年齢・声質）を書き足さない（基準の声と食い違うと声が揺れる）。

```
generate_asset({
  task: "text_to_speech",
  model: "seed-audio-1.5",
  speakers: ["<熊田課長の character_id>", "<緑川の character_id>"],
  fields: { prompt: "日本語。BGM なし、効果音なし。\n熊田課長「…」\n緑川「…」" },
  canvas_node_id })
```

ほかのモデルに外すのは理由があるときだけ:

| モデル | 使う場面 |
|---|---|
| `seed-audio-1.0` | 使わない（1.5 の下位。参照 3 本まで・`@Audio1` 記法） |
| `heygen-voice` | 1 人の長い語り（数分）で、参照 1 本の録音の声に寄せたいとき |
| `qwen3-tts-1.7b` | 参照音声は渡さない。`character_voices` の `is_current` の声データを使う（声データは見本音声からクローンして作る） |
| `elevenlabs-tts-v3` / `minimax-speech-2.8-hd` | 既製の声の名前（`voice`）。特定のキャラの声が要らないナレーション |

モデルごとの入力・単価は `get_model_capabilities` で引く（推測しない）。

- **掛け合いのテイク**（`seed-audio-1.5`。2 人以上の短い会話を 1 本で）: 行ごとに切って
  作ると間と受けの芝居が死ぬ。会話の塊（数行〜30 秒）ごとに 1 本で作る。`prompt` の型は
  「言語・BGM なし・効果音なし・間の速さ」→「`名前「台詞」` を 1 行ずつ」（声の説明は
  `speakers` が入れる）。間はト書きでなく `……` と句読点で書く（試作では「できません。」の後に
  約 1.8 秒の間が自然に入った）。作ったら `speech_to_text`（話者分離あり）で
  **台詞が一字一句そろっているか・行ごとに話者が分かれているか**を確かめる。試作では両方そろった
  （docs/_research/2026-12-05-sketch-anime-poc.md）。
- **まだ声の無いキャラだけの最初のテイク**は、`speakers` を外して `prompt` に話者ごとの声の説明
  （年齢・声の高さ・癖・感情の出し方）を書いて作る。採用したテイクからそのキャラの**平熱の読み**
  （叫び・笑い・ささやきを避け、普通の音量で 2 文以上・5〜30 秒）を切り出して基準の声に決める
  （`slice_media` で切り出し、`set_character_voice_from_take` に台詞と渡す。生成はしない）。
  参照は声質だけでなく**演技も縛る**ので、叫んだ行を基準にすると全部の行が叫び気味になる。
  2 本目のテイクからは `speakers` で作る。既に声があるキャラは、ユーザーが頼んだときだけ決め直す。
- **声が未登録のキャラ**は、画外台詞を読み上げる前に §3.6 で声を決める。
  既製の声で仮置きすると、差し替え漏れで同じキャラの声が途中で変わる。
- `character_id` が無い行（ナレーション・モブ）は `speaker_label` で誰かは分かるが
  声の既定が無い。繰り返し出るなら `create_character` で実体にして、声を持たせる。
- `delivery`（「震え声で」）は演技指示。モデルが受け取れるなら渡す。受けないモデルでは
  `prompt` に混ぜない（台詞として読み上げられる）。
- 読み上げた音声は取り込みで実際の尺が測られる。**動画のカットの尺に収まるか**は
  `list_cuts` の尺と見比べ、長ければ台詞を削って作り直す。
- ACP または Opusia プラグインでローカルの読み上げを試すときは、同じ採用声・台詞で演技指定を絞ったテイクから始める。
  読みや抑揚に問題があれば、アクセント指定の有無など一項目ずつ変えて聞き比べる。

**話数ごとに作り直さない。** 作り直すと同じ声のはずのものが微妙に違う。

## 3.6 オーディションテイクから基準声を決める

繰り返し出る人物は本編の生成前に声を確かめる。既に見本音声・採用声スロット・モデル別の声が
あれば、その声を使う。置き換えるのはユーザーが頼んだときだけ。

1. その人物らしい反応や感情が出る短いカットを選び、声参照なしで演じさせる。ローカルなど
   比較できる経路では数テイク試す。Opusia の有料動画生成は短い 1 カットから始め、追加の比較は
   プロジェクトの指定と予算に従う。
2. 芝居の自然さでユーザーと採否を決める。他の話者・劇伴・効果音の重なりが少ない単一話者の
   発話区間を、手元の編集処理か Opusia の `slice_media`（`media_type: "audio"`）で切り出す。
   元テイク、開始・終了時刻、実際に話した台詞を記録する。ローカル素材の登録は `director` の
   `references/local-vs-server.md` を使う。
3. 人物の見本音声として使う。新規人物は `create_character` の `voice_ref_asset_id` に渡せる。
   声スロットで管理する場合は、人物 ID から §3 の手順で既存スロットを引く。なければ人物の
   キーで `create_slot`（`expected_media_type: "audio"`）し、`set_slot_asset` で確定する。
   読み上げ時は発話の `character_id` から採用声を引く。
4. 採用声で短い別の台詞を試し、同じ人物に聞こえるかと、その台詞に合った間・抑揚を確かめる。
   音を確認できない環境では `get_asset_preview` の素材と確認してほしい区間を人に渡し、
   確認状況を記録する。

Kling の声 ID が必要な場合は、採用後の単一話者の区間（5〜30 秒）を `register_character_voice`
に `asset_id` と台詞で渡す。`list_characters` の `voices` を確認し、その `voice_id` を対応する
動画生成の `voice_ids` に渡す。採用動画のリテイク後も基準声を使い回す。Kling の声 ID を
取り直す場合は、ユーザーが依頼したときに `replace: true` を使う。

## 4. タイムラインへの受け渡し

音は最終的に `compositor` がタイムラインの変数に束ねる。

- 引き渡すのは **確定できる asset_id**（同 project の audio。または確定済みのスロット / キャンバス）。
- バンドル側の変数 id は `compositor` が決める。ここでは「どの音がどの役割か」が
  分かる状態（スロットのキー、またはアセットの名前）にしておく。

## 5. 音量とミックス

生成モデルは音量を揃えてくれない。BGM とナレーションを重ねるなら、
**タイムライン側で調整する**（HyperFrames のバンドルが持つ）。
ここで音源を音量調整のために作り直さない。

## 6. 音の演出

「どう作るか」はここまで。**どう使うと映像が良くなるか**は
[references/sound-design.md](references/sound-design.md) にある
（BGM を入れっぱなしにしない・無音・J カット / L カット・環境音・音量の順序）。
MV のように音が先に確定する形式は `genre-playbook` の MV 篇。

## 7. 曲の地図（MV は曲が先）

MV では**曲の構造がそのまま作品の構造**になる（`genre-playbook` の references/mv.md）。
あなたは曲を聴けないので、**機械が測り、あなたが表から名付けて分割を決める**（歌詞とフレーズは文字起こしから取る）。
道具は 3 つで、段取りはあなたが組む:

```
measure_music(project_id, asset_id)                 # 測る（1〜3 分。同じ版は二度測らない）。返りの table が小節の表。status="running" ならもう一度呼ぶ
write_music_map({project_id, asset_id, hearing, phrases, scene_plan})  # hearing = 表から読んだあなた自身の名付け（区間・編成の帯・出来事）、phrases = 文字起こしから。分割と合わせて audio_map.v2 を書く
get_document(<analysis_asset_id>)                   # 拍の列が要る計算だけ（beat_grid.py --analysis に渡す）
```

**`measure_music` は 1 回で終わらないことがある。** 1 回の呼び出しは約 40 秒で返り、計測が
続いていれば `status: "running"` が返る（計測はサーバで続いている）。**同じ引数でもう一度
呼ぶ** —— 走っている計測に相乗りして待つだけで、測り直しにはならない。`running` を失敗と
読んで推測の秒へ逃げない（2026-10-22 の本番で、
計測はサーバで保存まで済んでいたのに、拍の頭に乗らない秒でシーンを切った）。エラーが返った
ときは理由を読み、もう一度呼べば測り直す。それでも落ちるなら理由を人に返して止まる。

**分割（`scene_plan`）を決めるのはあなた。** 計測の表（誰が鳴っているか・音量）から
区間・出来事を自分で名付け、次を守る（`write_music_map` が保存前に検査し、落ちたら理由が返る）:

- シーンは小節頭で始まり、0 小節目から最後まで隙間なく並ぶ
- **magnitude 2 以上の出来事（kime と stop を除く）は必ずシーンの頭**。短くても割る
  （8 秒のギターだけのイントロも 1 シーン）。キメと止めは割らず、編集がそこで切る
- それ以外の頭は区間の頭かフレーズの頭だけ。30 秒を超えそうなときだけフレーズの頭で割る。
  生成の都合（1 回で作れるカット数）で割らない
- `visual` は編成から（`genre-playbook` の references/mv-dynamics.md §7）。前のシーンと同じ説明を使い回さない
- `cut_hint`: 盛り上がっているかキメがあれば `beat_cut`、ほかは `phrase_flow`

**名付け（`hearing`）は表だけが根拠。** 誰が鳴っているか・音量の落ち込み・キメ候補から読む。
表から決められない箇所（落ちサビかただの間奏か、アクセントが全員のキメかドラムのフィルか）は、
推測で断定せず `note` に「表からの推定」と書き、完了カードで人に確認を頼む。
時刻は常に計測の小節頭を使う。

名付けが計測と食い違って見えたら（表では全員鳴っているのに「ギターだけ」等）、表を信じて直してから渡す。**地図を `put_document` で手書きしない** ——
保存の門が計測と食い違う地図を断る（2026-10-09 の本番で、継ぎはぎの地図が編成もキメも
持たずに下流へ流れた）。道具が落ち続けるときは、理由をそのまま人に返して止まる。

計測（`music_analysis.v1`）が持つもの: 拍と小節頭の時刻（`beats_sec` / `downbeats_sec`。
**実測**）、BPM と 1 小節の拍数、小節ごとの音量（LUFS）と**鳴っている stem**
（vocals / drums / bass / guitar / piano / other）、キメ候補（8 分の格子から外れた強い打点。
多くはキメではない）。同じ版は二度測らない。

地図（`audio_map.v2`）が持つもの。**時刻はすべて計測の小節頭**なので、そのまま境界に使う:

| 項目 | 使い方 |
|---|---|
| `sections[]`（label / start_bar / end_bar / start_sec / end_sec / energy / note） | 区間。曲を隙間なく覆う |
| **`arrangement[]`**（start_bar / end_bar / start_sec / end_sec / **parts** / density） | **編成の帯**。いま誰が鳴っているか（「ギター」「シンセパッド」…）と厚さ 0〜5。**画に誰を映すかの正本**（`genre-playbook` の references/mv-dynamics.md §7） |
| **`events[]`**（at_sec / bar / **kind** / parts / **magnitude** / note） | **画が反応すべき変化**。`instrument_in` / `instrument_out` / `full_band_in` / `breakdown` / `solo_start` / `solo_end` / `kime` / `stop` / `drop` / `build` / `vocal_in` / `vocal_out`。magnitude 3 = 曲の山、2 = 画が必ず追う、1 = 小さな変化。キメと止めの時刻は計測の打点 |
| `phrases[]`（start_bar / start_sec / bars / section / lyric） | フレーズの頭と、歌われる行（無ければ null）。シーンはここ・区間の頭・境目の出来事でだけ替える |
| **`lyric_lines[]`**（start_sec / end_sec / text / section。歌詞の時刻合わせで足す） | **行ごとの歌詞と時刻**。テロップの出入り・歌詞で切るカット・どのカットでどの行を歌うかの正本 |
| **`scene_plan[]`**（sections / start_bar / bars / start_sec / end_sec / cut_hint / visual / **reason** / **hits_sec**） | **あなたが決めた分割**。秒・`reason`（その小節で何が起きるか）・`hits_sec`（中のキメの打点）は書くときに入る。`screenwriter` の references/other-formats.md §2 がそのまま `plan_scenes` に写す。`cut_hint` は 2 値なので、区間ごとの既定の切る根拠（`film-grammar` の beat-sync.md §2）は `visual` に書いてある |
| `time_signature` / `mood` / `text` | 拍子・雰囲気・カードの 1 行 |

- 曲が持ち込みなら `search_assets(media_type="audio")` で引く。無ければ
  `generate_asset`（`text_to_music`）で作ってから
- **歌のある曲は、地図の直後に歌詞の時刻を取る**（歌詞を画面に出さない MV でも取る。
  歌詞で切るカット・歌唱カットの割り当てにも使う。費用は `estimate_asset_generation` で引く）:
  1. `generate_asset(task=speech_to_text, media=[{slot: source_audio, asset_id: <曲>}],
     canvas_node_id: <document の空ノード>)`（素材から作るので盤面必須）
  2. `read_transcript(<文字起こし>)` で `[開始-終了] 本文` の行を読む
  3. **文字の正本を決める**: ユーザーが渡した正式な歌詞 ＞ 地図の `phrases[].lyric` ＞
     文字起こしの本文。歌の聴き取りは誤字が出るので、**時刻だけ**を文字起こしから取る
     （正本の 1 行ごとに、対応する語の頭を開始、最後の語の終わりを終了にする）
     → `python3 <SKILL_DIR>/scripts/lyric_align.py --lyrics <正本> --transcript <行の JSON> --map <地図>`
       が行ごとに割り当て、`lyric_lines` 入りの地図と見つからない行（4 へ）を出す
  4. 文字起こしが歌を拾えていない区間（地図では歌詞があるのに行が無い）は、手元の歌詞の
     テキストから自分で補う。**精度は文字起こし次第で保証できない**ので、補った行は
     `source: "agent"` と書き、完了カードで人に伝える（文字起こしで取れた行は `"transcript"`）
  5. 地図に **`lyric_lines[]`**（`start_sec` / `end_sec` / `text` / `section`）として
     書き足す（`get_document` → `put_document(asset_id=<地図>)` で全体を書き戻す）。
     以降、テロップ・歌詞で切るカット・歌唱カットはすべてここを見る
- **歌唱カットの口合わせ**（mv.md §7 ルート B「音を渡して生成」）は、その区間の音を
  **切って**から `generate_scene` の `reference_audio` に渡す（曲を丸ごと渡さない）。
  **全区間を 1 回で切る**（曲は 1 回だけ落とされ、区間ごとに素材が 1 つずつできる）:
  ```
  slice_media({ asset_id: <曲>, media_type: "audio", canvas_id,
                ranges: [{ start_ms: 7400, end_ms: 22200 }, { start_ms: 22200, end_ms: 37000 }, …] })
  ```
  返った素材（区間の順）の `id` を各シーンの `reference_audio` へ。尺は `get_asset` の `qc` で確かめる。
  **手元で ffmpeg → `create_upload_ticket` → `register_upload` を区間の数だけ回さない**
  （往復が増えるだけで、途中で落ちると一部の区間だけ残る）
- 完成の曲は 1 本のオーディオトラックに置く（`compositor` §10）

## 8. 音の確認は人に渡す

ナレーション・台詞・BGM の出来（読み・間・ノイズ・用語の読み間違い）は、あなたも他の誰も
確かめられない。**確かめたふりをしない**。完了カードに「未確認」と書いて人に渡す。
文字起こし（`speech_to_text` → `read_transcript`）で台詞の内容と時刻までは確かめられるが、
音質や読みの自然さは分からない。
