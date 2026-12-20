# 手応えの作り方（量の目安と道具ごとの書き方）

`SKILL.md` §2 の出来事に使える表現の候補。まず入力への反応と、確定した結果の差を見せる。表の数値は短いアクションで選んだ効果の出発点。全てを重ねない。
`$game-staging` で決めた視線と次の入力を守る。動きの制限は `SKILL.md` §5 に従い、連打・多重発生でも点滅や揺れで覆わない。

キャラ・UI の動きの時間と緩急、トゥイーンの共通部品（`pop` / `squash` / `Spring`）は `$game-motion`（SKILL.md・assets/motion.gd）。

目次: 1 量の表 / 2 共通の作り（`effects`・ヒットストップ・揺れ・伸び縮み）/ 4 Godotの2D/3D / 6 効果音の 3 種類

## 1. 量の表

| 出来事 | 候補から選ぶ | 量の目安 |
|---|---|---|
| 押した | 押した物を 5〜10% 縮める / 明るくする → 80〜120ms で戻す。短い音 | 同じフレームで始める |
| 良い | 伸び縮み（縦 1.2 × 横 0.8 → 150ms で戻る）、パーティクル **6〜16 個**（0.3〜0.5 秒で消える）、浮かぶ数字（上へ 20〜40px・0.6 秒・後半で薄く）、高い音 | 100〜200ms |
| 当てた（攻撃が敵に当たった） | 敵の姿勢や輪郭が変わる。必要に応じ短い停止（下の表）、ノックバック、材質に合う音 | 連射時は反応を集約し、予兆を残す |
| 悪い | 何に当たったか、どの方向からかを残す。重い衝突には短い停止や揺れを検討する | 被弾時の停止は 50〜100ms が起点。揺れは最長 0.3 秒、振幅は画面短辺の 2% まで。`trauma`（0〜1）の二乗で減衰 |
| 記録更新・クリア | 数字が増える（0.5 秒）→ 「NEW RECORD」が跳ねる（0.3 秒）→ 音 | 合計 1〜1.5 秒。タップ / キーで即座に最後の状態へ |
| 無効な操作 | 横に 4px 震える（2 往復）/ 一瞬灰色 + 短い低い音 | 100ms |

ヒットストップを使う場合の長さ（短い反復で操作が詰まる時は減らす。`$game-controls` の references/genres.md・`$game-design` の references/genres-minimum.md も同じ値）:

| 場面 | 長さ |
|---|---|
| 連射する武器の 1 発が当たった（シューティング・ツインスティック） | 10〜20ms（止めすぎると連射が詰まる） |
| 1 回ずつの攻撃が当たった・敵を踏んだ（アクション・3D） | 50〜80ms |
| 格闘の打撃が当たった | 4〜6 フレーム（66〜100ms）。止まっている間も次の入力は受け付ける |
| やられた（自分が被弾した） | 50〜100ms |

イージング: 出るときは `easeOutCubic`（`1 - (1 - t) ** 3`）、消えるときは `easeInQuad`（`t * t`）で出るときの 6〜7 割の長さ。

## 2. 共通の作り

- **`effects`（0〜1）は 1 か所で掛ける**。揺れ・点滅・パーティクルを作る関数の中で掛け、呼び出し側に分岐を散らさない。
  `effects == 0` のとき、これらは呼ばれても何も起きない。必須の印や結果は残す。音はミュート設定を守る。
- **ヒットストップはゲームの時間だけを止める**。UI・音・入力の押下状態は止めない。実時間で解除する（ポーズや画面が隠れたときに狂わない）。
- 揺れは**カメラ（`Camera2D.offset` / 3D はカメラの位置のずらし）で**行い、ゲームの座標（当たり判定）は動かさない。HUD は揺らさない。
- 浮かぶ数字・パーティクルは寿命付きで持ち、寿命が尽きたら消す（同時に出す数に上限を決める）。

次は単発の衝突を扱う一人用の部分例。時間倍率を他の処理が変更せず、演出中に画面が切り替わらない前提。
連続・中断がある場合は下の注意に従う。オンラインや精密な入力が必要な場面で全体の時間を止めない。

```gdscript
# juice.gd（Camera2D と初期化済みの sfx_bad を使う）
var effects := 1.0          # 設定の「画面の揺れ」で 0 になる（SKILL.md §5 / §7）
var trauma := 0.0           # 揺れの強さ 0〜1
var camera: Camera2D
var _rng := RandomNumberGenerator.new()

func hit(strength: float) -> void:              # 悪い出来事。strength は 0〜1
	hitstop(0.05 + 0.05 * strength)
	trauma = minf(1.0, trauma + strength * effects)
	sfx_bad.pitch_scale = _rng.randf_range(0.92, 1.08)
	sfx_bad.play()

func hitstop(seconds: float) -> void:
	Engine.time_scale = 0.05                    # 0 にはしない
	await get_tree().create_timer(seconds, true, false, true).timeout   # 実時間で数える
	Engine.time_scale = 1.0

func _process(delta: float) -> void:
	var real := delta / maxf(Engine.time_scale, 0.0001)   # 止まっている間も揺れは実時間で減る
	trauma = maxf(0.0, trauma - real / 0.3)
	var amount := trauma * trauma * 14.0                  # 720 基準の論理 px
	camera.offset = Vector2(_rng.randf_range(-1, 1), _rng.randf_range(-1, 1)) * amount

func squash(node: Node2D, stretch: Vector2) -> void:     # 例: ジャンプ (0.6, 1.4)、着地 (1.4, 0.6)
	if effects <= 0.0: return
	node.scale = stretch
	node.create_tween().tween_property(node, "scale", Vector2.ONE, 0.25).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
```

- 同じ対象に続けて Tween を掛けるなら、前の Tween を変数に持って `kill()` してから作る（競合して元に戻らない）。
- ヒットストップやスローは一か所で管理し、重なる場合は終了時刻が遅いものまで。中断・再開・画面遷移でも元の倍率やカメラ位置を復元し、古い解除処理を次の場面で発火させない。

## 4. Godotの2D/3D

固定版GodotのAPI定義を確認する。実装の決まりは `$game-godot` references/best-practices.md の「Juice」「Audio」。
§1 の量と §2 の作りを Godot へ写すと:

| 手応え | Godot での書き方 |
|---|---|
| ヒットストップ | `Engine.time_scale = 0.05` → `get_tree().create_timer(秒, true, false, true).timeout` で 1.0 に戻す（元の倍率が 1.0 の単発例。最後の true で実時間）。UI の Tween は `set_ignore_time_scale(true)`。乱戦は当たった 2 体だけ止める。オンラインの権威 tick と入力送信は止めない |
| 揺れ | `trauma`（0〜1）を足し 0.1〜0.3 秒で減衰、`Camera2D.offset`（3D はカメラの子の位置）へ `trauma² ×` 数〜15px（720 基準）。向きのある出来事はその向きに揺らす。`position` は揺らさない |
| 伸び縮み | `scale` を Tween で（ジャンプ (0.6, 1.4)・着地は落下の速さに比例して最大 (1.6, 0.4) → 0.2〜0.35 秒で 1 に戻す）。同じプロパティの前の Tween は `kill()` |
| 命中の印 | 敵の姿勢、形、輪郭や局所の傷で示す。繰り返す明滅を避ける |
| 粒子 | 動く発生源は `CPUParticles2D`（物理補間時）。`one_shot` は `restart()` か複数を使い回す。上限を決める |
| 効果音 | `max_polyphony` 4〜8、`play()` の前に `pitch_scale = randf_range(0.92, 1.08)`。連鎖は回数で音程を上げる。Web ではバスのエフェクトが鳴らない |
| 押した反応 | 押したフレームで画面のボタン・主役の見た目を変える（入力を待つアニメの後で動かさない） |

HUDは別CanvasLayerへ置く。全画面flashを使わない。不要なエフェクトと音はシーン終了時に解放する。
`effects=0` や動き軽減では揺れ・点滅・粒子を止め、操作と結果の合図は形や表示で残す。音を消した時も、色の違いが見えにくい時も結果を読み取れるようにする。

## 6. 効果音の 3 種類

最低限、**押す / 良い / 悪い** の 3 つを用意する。素材ツールで作るなら `$game-asset-tools` の効果音。
無いときは起動時に PCM を合成して `AudioStreamWAV` にする（Web の sample 再生でも鳴る。`AudioStreamGenerator` の
手続き生成は Web で鳴らないので使わない）。作るのは起動時に 1 回だけで、鳴らすたびに作らない:

```gdscript
func tone(from_hz: float, to_hz: float, seconds: float, volume: float, square := false) -> AudioStreamWAV:
	var rate := 22050
	var count := int(seconds * rate)
	var data := PackedByteArray()
	data.resize(count * 2)
	var phase := 0.0
	for i in count:
		var t := float(i) / count
		phase += TAU * lerpf(from_hz, to_hz, t) / rate
		var wave := signf(sin(phase)) if square else sin(phase)
		var envelope := (1.0 - t) * (1.0 - t)          # 立ち上がりは即、すぐ減衰
		data.encode_s16(i * 2, int(clampf(wave * envelope * volume, -1.0, 1.0) * 32767.0))
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = rate
	stream.data = data
	return stream

# 起動時に: press = tone(660, 520, 0.05, 0.3, true) / good = tone(660, 1320, 0.15, 0.5) / bad = tone(220, 90, 0.2, 0.5, true)
```

鳴らす `AudioStreamPlayer` は `bus = &"SFX"`、`max_polyphony` 4〜8。鳴らす前に 音の高さに意味のない効果音は `pitch_scale` を 0.92〜1.08 で少し揺らしてもよい。音楽や判定の合図には無作為な変化を加えない。

連続で良いことが起きる遊び（連鎖・コンボ）は、回数に応じて `good` の `pitch_scale` を少しずつ上げると続けた手応えが出る。
