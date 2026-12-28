# Generation Profile — `game` / SDK v2 — 仕様書

この文書は **生成 Agent が参照する仕様の目次**である。Agent が書くコードの契約そのものは
`<kit>/sdk/` に展開された SDK パッケージの中にあり、**そちらが正本**。
ここは「どれを、どの順に読むか」だけを示す。

Platform 側の対応行は `generation_profiles(kind='game', sdk_version=2)`
（`spec_key` = この文書、`instructions_key` = `instructions.md`）。

## 1. 置かれているもの

開発プレビューの制作契約は`skills/game-playtest/references/development-preview.md`。
`sdk/app-sdk/build-config/kit.mjs debug-catalog` / `debug-validate`でカタログと参照を検査する。
本番`dist/`と開発`debug-dist/`（カタログと開発用packだけの差分）は別成果物。通常開始・stage/preset・本編factoryの試験場を維持する。
Debug MenuのUIと試験用の処理は各ゲームの`godot/dev/`に作成し、カタログは根の`debug/`に置く。SDKは検査・通信・結果・timeoutを共有し、Platformは認可・専用Scopeと開発起動を担当する。ゲームごとの配置や試験表示を全作品共通画面へ固定しない。

手元では、読むもの（`<kit>` = Creator Kit）と作業ディレクトリ（`./`）が分かれている。`<kit>` の下は
次の図の `sdk/` `profile/` `skills/` と同じ形で、ほかに `scripts/kit.mjs`（Kit の CLI）がある。
作業ディレクトリは `.tokoyo.json`・`source/`（作るプロジェクト）・`input/`・`outputs/`・`assets-cache/`（`instructions.md` §8）。

```text
/workspace/
├── sdk/                     # Platform が配る契約（環境テンプレートの files）
│   ├── app-sdk/
│   │   ├── spec.md          # ★ App（画面）の API 契約。最初に読む
│   │   ├── MIGRATION.md     # 版を上げるときの差分
│   │   ├── types/           # .d.ts（TypeScript の型。実装は含まない）
│   │   └── build-config/    # kit build（Godot の export と固定の橋渡し。変更しない）
│   ├── sample-godot/        # Godot Web/nativeの描画・保存・端末API
│   ├── sample-godot-multiplayer/ # Godot Web/native対戦。GDScript画面とGodotの対戦サーバー（`godot/server/rules.gd`）
│   ├── package.json         # 使える第三者ライブラリ（版は完全一致）
│   ├── npm-shrinkwrap.json  # その lockfile（integrity。setup が npm ci で入れる）
│   └── node_modules/        # ビルドの道具（rollup / typescript。これ以外は無い）
├── profile/
│   ├── spec.md              # この文書
│   └── instructions.md      # 作業手順と出力の約束
├── skills/                  # Agent Skills（名前と説明が最初から見えている。`$<名前>` で使う）
│   ├── game-design/         # 企画と工程（面白さの仮説・最初の一周・ジャンルの下限・rules.gd / tuning.gd）
│   ├── game-user-stories/   # 起動から終了までの画面とユーザーストーリーの網羅（design/user-stories.json・stories-check）
│   ├── game-onboarding/     # 初見・新しい操作・誤操作・自力での応用・復帰とヒント
│   ├── game-narrative/      # シナリオ・行動と発見で語る場面・NPCの案内・敵の登場・伏線・選択と周回
│   ├── game-dialogue/       # キャラ同士の会話・掛け合い・口調・相手との関係とその変化
│   ├── game-staging/        # 場面演出（予兆・視線・音・間・結果と操作の受け渡し）
│   ├── game-art-direction/  # 見た目の合意・画風・写実的な材質と照明（references/photoreal.md）
│   ├── game-level-design/   # ステージ/マップ（体験・進行・空間候補・仮組み・到達/進行検査・選定）
│   ├── game-character-camera/ # 動きとカメラ（ジャンプの式・コヨーテタイム・2D カメラ・三人称/一人称・ロックオン）
│   ├── game-combat/         # 戦い（予備動作と当たり判定の時間・被弾の反応・敵の役割・ボス）
│   ├── game-motion/         # 動き（タイミングと緩急・2D の連番 assets/sprites.gd・3D の AnimationTree・UI の動き assets/motion.gd）
│   ├── game-difficulty/     # 難しさの狙い（腕前別の勝率・突破率）と、放置・連打・初めての人・上手い人で測る確かめ方
│   ├── game-balance/        # 数値の設計（時間と回数の表・難しさの曲線・自動プレイの分布 assets/balance_sim.gd・経済と確率）
│   ├── game-playtest/       # 自分で遊んで確かめる（rubric・ルール検査 assets/playtest_rules.gd・前の版の試遊結果）
│   ├── tokoyo-continue/     # ローカル・クラウドの固定ソースと共有文脈を受領し続きを作る
│   ├── game-controls/       # PC とスマホの操作（InputMap・移動スティック・操作方法の画面・ジャンル別の割り当て）
│   ├── game-screen-layout/  # 画面の追従・HUD・タイトル / ポーズ / リザルト
│   ├── game-asset-tools/    # 参照検索CLI・制作レシピ・画像生成と素材ツール（MCP）
│   ├── game-godot/          # サービス内Godot制作・Web/native出力・既存SDKとプレビューの接続
│   ├── game-3d-and-bundles/ # Godot素材・PCKの容量（64 MiB）・メモリ・WebGL 2（references/web-rendering.md）
│   ├── game-3d-studio/      # Blender で 3D の素材を作る（モデリング・リグ・リターゲット・3D から 2D）
│   ├── game-physics/        # Godot物理とSpaceサーバー物理の分離
│   ├── game-open-world/     # 広い世界（チャンク・seed・地域ごとの読み込みと解放）
│   ├── game-multiplayer/    # オンライン対戦（2〜8 人・役割・TokoyoSpace・表示の補間）
│   ├── game-leaderboard/    # ランキング（ボードの決め方・送る瞬間・順位表の表示）
│   ├── game-documents/      # 非同期対戦・共有の場（Schema・手番・衝突・招待とマッチング）
│   ├── game-ai/             # ゲーム内 AI（指示文・Structured Outputs・費用・失敗しても遊べる作り）
│   ├── game-ux/             # 遊べる体験（最初の 1 手・手応え・読める文字・点滅と揺れの上限・再挑戦・設定の保存）
│   ├── game-listing/        # 公開ページの掲載情報（名前・説明・遊び方・ジャンル・タグ・アイコン・カバー）
│   └── game-merge/          # 2 つの版を合わせる（マージ）
├── input/                   # 前の版・今の掲載情報（listing.json）・前の版の試遊の結果（playtest-report.json）・作業ブランチの役割とmain（branch.json）・マージの材料（instructions.md §4.0）
└── outputs/                 # ここに置いたものだけが Platform に渡る
```


## 2. 読む順序

| # | 読むもの | そこから得るもの |
|---|---|---|
| 1 | `<kit>/profile/instructions.md` | 何を作り、何を `outputs/` に置くか |
| 2 | `<kit>/sdk/app-sdk/spec.md` | `manifest.json` の形、Capability、GDScript の facade（`TokoyoApp` / `TokoyoDevice` / `TokoyoSpace`）とその下の `app.*` の契約、禁止事項 |
| 3 | `<kit>/sdk/sample-godot-multiplayer/godot/server/rules.gd` と Skill `game-multiplayer` | 対戦を作る場合のみ。`TokoyoRules` の書き方（入力の宣言・`step`・`finish`） |
| 4 | `<kit>/sdk/sample-godot/`（対戦は `sample-godot-multiplayer/`） | 1〜3 を満たした最小の Godot 実装。**構成はこれに倣う** |
| 4b | `<kit>/skills/*/SKILL.md` | 操作・画面・素材・3D・対戦・ランキング・ゲーム内 AI・掲載情報の作り方（`instructions.md` §0 の表のとおりに使う） |
| 5 | `<kit>/sdk/*/build-config/` | `kit build` の実体（読むだけ。変更しない） |

## 3. この Profile が固定していること

| 項目 | 値 | 理由 |
|---|---|---|
| `manifest.json` の `kind` | `"game"` | この Profile の対象 |
| `manifest.json` の `sdkVersion` | `2` | 配る SDK の版。Platform はこれ以外を受け付けない |
| `manifest.json` の `godot` / `entrypoint` / `bundles` | `godot` は必須（`version: "4.5.1"`）、`entrypoint` は `"app.bundle.js"`、`bundles` は `{ "godot_native": { "load": "demand" } }` だけ | Web/native共通のGodot 4.5.1 Compatibility renderer。JS/TSで書くゲームは作れない |
| `manifest.json` の `runtimeVersion` | `1` | Shell の版。Platform が互換表で解決する |
| 対戦人数 | 2〜8（`{ "min", "max" }` か役割ごとの `roles`） | Platform の範囲。9 人以上・1 人の対戦は受け付けない（Platform の練習モードは無い） |
| 個人のセーブ（`TokoyoApp.save`。契約は `app.store`） | 1 件 **1 MiB** まで（送る JSON の長さ。`blob` 型は gzip + base64 の後）・書き込みは毎分 12 回。大きな値は `blob` に置き、世界は seed + 変えたところだけ、オートセーブは 1 分に 1 回 | Platform の上限（`<kit>/sdk/app-sdk/spec.md` §3.2） |
| 外部通信 | 不可（`externalNetwork: false`） | Shell の CSP が `default-src 'none'` |
| 端末の機能（傾き・マウス固定・カメラ・マイク） | `capabilities` と `device` に宣言し、傾き・カメラ・マイクは `TokoyoDevice`（契約は `app.device`）、マウス固定は Godot の `Input.mouse_mode` を使う（`$game-controls`）。`required` は原則 `false` | Platform が宣言と呼び出しを突き合わせる。宣言の無い機能は iframe で使えない（`<kit>/sdk/app-sdk/spec.md` §8.4） |
| 依存の追加 | Kitの固定lockfileだけ（rollup/typescript） | 描画・物理はGodot。JS描画エンジン・codec・client物理は同梱しない |

## 4. 仕様と食い違いが出たとき

**`<kit>/sdk/*/spec.md` が正本**。この文書や過去の記憶と食い違ったら spec.md に従う。
spec.md に書かれていない API・グローバル変数・ネットワーク経路は**存在しない**ものとして扱う
（静的検証と実行時の CSP がどちらも落とす）。
