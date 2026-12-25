# ミニアプリの仕様（SDK・Project・禁止事項）

この文書が**FDPocket が提供する API の契約**である。Platform の API・グローバル変数・外部 URL を推測して実装しない。
端末機能は標準 Web API を使い（§3.4a）、外部への通信は §2 と §9 の宣言と制限に従う。
型の正本は Kit が置くビルド済みの SDK（`packages/miniapp-sdk/`。`.d.ts` 付き）で、迷ったら型を読む。

## 0. 利用者の要望から機能を選ぶ

利用者の言葉を手掛かりに、必要な機能を組み合わせる。選んだ機能の節と Skill を読み、実行する App、誰の権限で動くか、
必要な宣言・同意・利用料、確かめられる環境を確認して実装する。既存アプリではその版の SDK と `infra/project.yaml` も照合する。

| App の種類 | どんなときに使うか | 実装手順 |
|---|---|---|
| `kind: web` | 利用画面・管理画面を作る。管理画面は `access: restricted` と必要な Permission で守る | §2・`$fdpocket-app-ui`・`$fdpocket-app-admin` |
| `kind: api` | ボタンからサーバー処理を呼ぶ、応答後に短い補助処理を続ける、秘密が必要な外部 API や Webhook を扱う | §2・§3.2a・`$fdpocket-app-integrations` |
| `kind: jobs` | 予約した処理・UTC の定期処理・完了イベントを扱う。ジョブの実行主体で使える API は §3.2a を参照 | §2・§3.2a・`$fdpocket-app-integrations` |
| `kind: python` | 画面を閉じた後も利用者のデータを処理する。CPU タスク、GPU タスク、ASGI サーバーを用途に応じて選ぶ | §2・§3.9・`$fdpocket-app-python` |
| `kind: mcp` | 外部の AI から本人の権限でアプリ内の操作を呼べるようにする | §2・§3.11・`$fdpocket-app-mcp` |

| 利用者がしたいこと | 使う機能 | 実装手順 |
|---|---|---|
| 誰が使っているかを知る、プロフィールを表示する | `client.auth`・`client.profile` | §3.1・§3.1a |
| 記録を残す、一覧や集計、文字・意味で検索する | `client.db`・`client.idempotent`、全文検索・ベクトル検索 | §3.2・§5・`$fdpocket-app-data-model`・`$fdpocket-app-search` |
| 家族・チームで共有する、利用者を招く | `client.workspaces`・`client.users`、Workspace のポリシーと Role | §3.7・§3.7a・`$fdpocket-app-admin` |
| 写真・資料を添付・表示する | `client.storage`、バケットとファイルのアクセス規則 | §3.3・`$fdpocket-app-storage` |
| 他の人の変更をすぐ表示する、参加中の人を表示する | `client.realtime`、行の変更購読・Broadcast・Presence | Realtime 節 |
| 共有する、別画面へ移動する、言語や外観を合わせる | `client.ui`、埋め込み時と直接開いたときで利用できる操作が異なる | §3.4・`$fdpocket-app-pwa` |
| 写真を撮る、声を録る、現在地を入力する | カメラ・マイク・現在地の標準 Web API。利用環境と本人の許可に応じて使う | §3.4a |
| 利用者の PC で動かし続ける（社内のプリンタへ送る、PC のファイルを読み書きする、社内の機器やコマンドを使う、メニューバーに常駐する、ログイン時に起動する） | `desktop()`。FDPocket Desktop（デスクトップ版）で開いたときだけ使える。利用者が App ごとに許可する | §3.4b |
| スマホがスリープしても続ける（移動中の位置を記録する、長い録音を続ける、音声を鳴らし続ける、大きなファイルを送る） | `client.device`。どの環境でも同じ呼び方で使える（画面を消した後も続くのは FDPocket のスマホアプリだけ）。位置と録音は利用者が許可する | §3.4c |
| 利用者の投稿を通報する、相手をブロックする | `client.safety` と非表示のデータポリシー | §3.5 |
| 更新や締切を知らせる | `client.notifications` で許可を扱い、トリガーまたはサーバー SDK と通知テンプレートで送る | §3.6・`$fdpocket-app-notifications` |
| 要約、下書き、画像の読み取り、意味検索用の変換をする | `client.ai` または実行場所に合うサーバー SDK。利用料とデータアクセスを確認する | §3.8・`$fdpocket-app-ai` |
| 頼んだ処理の進み具合や結果を開き直して見る | `client.python` と保存した実行 ID、依頼者の権限での状態取得 | §3.9・`$fdpocket-app-python` |
| AI に任せて、調べる・まとめる・記録するなど複数の手順を自動で進める | `client.agent`（宣言したエージェントが mcp App のツールを使う）。同期は `run`、裏で続けるなら `start` と `watch` | §3.12・`$fdpocket-app-agent` |
| 接続したカレンダー、メール、ファイルなどを読む | `client.connections`、サービスの利用可否と利用者の許可を確認する | §3.10・`$fdpocket-app-integrations` |
| 画面から自分のアプリの API を呼ぶ | `client.fetch` と `apiPath`。API はそのリクエストの利用者を引き継げる | §3・§3.2a・`$fdpocket-app-integrations` |

`client.projectId`・`client.app` は現在の Project と App の識別子、`client.gateway` は SDK が使う Gateway の URL（§3）。
アプリ内の利用者が添付するファイルは §3.3、制作の依頼に添付された資料は `$fdpocket-app-documents` で扱う。
対応範囲や利用条件を説明するときは、SDK の名前を選ばせず、何ができるか、設定が必要か、誰に見えるか、費用がかかるかを伝える。

## 1. 作るもの

**Project**（1 つのモノレポ）を作る。Project は複数の **App** を持ち、同じ Project の App は
**データベース・ユーザー・権限・ファイルを共有**する。App ごとの違いは `infra/project.yaml` の capability で表す。

App の種類は §0。画面 App は Vite + React の SPA で、`admin` は管理画面用の `web` App の命名例。
`web` を持たない構成も作れる。App の名前・個数・予約語は §2。

画面の App は **App ごとのオリジン**（`https://{project}--{slug}.{apps-domain}`。main・プレビューは末尾に環境の印が付く）で配られ、
どの App もそのオリジンの `/` に置かれる。同じ Project の別の App とはオリジンが違うので、localStorage・IndexedDB・Cookie・
端末機能の許可は App ごとに分かれる。別の App へは相対パス（`/admin/` など）でリンクせず、SDK の `client.ui.navigate({ app, path })` で開く。
`/api/<slug>/` はどの画面 App のオリジンでも同じ相対パスで呼べる。
スーパーアプリ（Web / iOS / Android）からは iframe / WebView に埋め込まれて開く。直接開かれることもある。

```text
<project>/                   # ./source/（git のリポジトリ）
├── apps/
│   ├── web/                 # src/main.tsx, src/routes/（ファイルベースのルート）, vite.config.ts
│   └── admin/               # 任意
├── packages/
│   ├── db-schema/           # schema.zmodel（編集する）, platform.zmodel（Kit が置く）, migrations/, masters.ts, seed.ts
│   ├── sdk/                 # src/index.ts（client と schema）+ src/zenstack/（kit generate の生成物）。編集しない。commit する
│   ├── ui/                  # shadcn の部品と globals.css
│   ├── <name>/              # 共有 package（任意。複数の App で使うコード。@workspace/<name>。足し方は $fdpocket-app-structure）
│   ├── miniapp-sdk/         # Kit が置くビルド済みの SDK。編集しない。commit する
│   └── project-protocol/    # 同上（SDK の依存）
├── infra/project.yaml       # App・capability・バケット・Role の宣言（§2）
├── listing/                 # 掲載情報（§10）
├── design/                  # context.md（依頼者の文脈と決めたこと）/ test-plan.md
├── bunfig.toml              # 変えない（§8）
├── bun.lock                 # commit する（§8）
└── package.json             # workspaces: apps/*, packages/*
```

**構造の決まり**（`kit check` と取り込みの検証が止める）: 使う package は使う側の `package.json` に宣言する。
App は別の App を import しない（共有するコードは `packages/` へ出す）。package は App を import しない。
`../` で他の package のファイルを触らず、`@workspace/<name>` で import する。置き場の判断・共有 package の作り方・App の足し方は `$fdpocket-app-structure`。

`kit new` がこの形を作る。App の `vite.config.ts` は `createAppConfig('<slug>', import.meta.dirname)`
（`@workspace/miniapp-sdk/vite`）を呼ぶだけにする。配信の場所・出力（Project の根の `dist/<slug>/`）・
TanStack Router / React / Tailwind のプラグイン・`kit dev` の App の開き先（`http://{project}--{slug}.localhost:5173/`。5173 の入口が
ホスト名で App を選び、App ごとの Vite へ中継する）・
ビルド時の定数（`__PROJECT_ID__` / `__APP_SLUG__`）を決める。定数の値は `kit build` / `kit dev` が渡す。Gateway の URL は成果物に焼き込まず、`createClient` が Host の `context.gatewayUrl` から受け取る（契約の互換性。`contract-compatibility.md` §3.4）。

## 2. `infra/project.yaml`

Platform が検証・正規化して版に記録する。`kit generate` が同じ検査をする（`.kit/generated/project.json`）。

```yaml
version: 1
sdkVersion: 3
apps:
  web:
    kind: web
    access: public                       # public | restricted
    displayName: { ja: "タスク", en: "Tasks" }
    capabilities:
      models:                            # モデル（camelCase）× 操作: read | create | update | delete
        task: [read, create, update, delete]
        user: [read, update]
      buckets:                           # バケット × 操作: read | write | delete
        attachments: [read, write, delete]
    anonymous: { allowed: false, write: false }
  admin:
    kind: web
    access: restricted
    requiredPermission: app.access.admin # restricted には必須（public には書けない）
    capabilities:
      models:
        user: [read]
        projectRole: [read, create, update, delete]
buckets:
  attachments:
    public: false                        # true のバケットだけ visibility: public を CDN で配れる
    maxBytes: 10485760                   # 5 GiB まで
    contentTypes: [image/*, application/pdf]
    # delivery: proxy                    # 毎回認可する表示用URL。public: false 必須
    # appScoped: true                    # App間で共有しない場合。public: false 必須
roles:                                   # Role 名 → Permission（a.b の形。platform.* は予約）
  admin: [app.access.admin, users.manage, roles.manage, audit.read]
  member: [workspace.create]
defaultRoles: [member]                   # 初めて使った人に付く
ownerBootstrap: [admin]                  # Project の作者に付く
```

| 規則 | 内容 |
|---|---|
| App | 1〜16個、任意slug（2〜32 文字。英小文字で始め、英小文字・数字を 1 つの `-` でつなぐ: `[a-z][a-z0-9]*(-[a-z0-9]+)*`。`--`・末尾の `-` は不可。`main` と `s-` + 16 進 12 桁は環境の印なので不可）。kind は §0。mcp は 1 Project に 1 つまで。他の kind は複数可。画面Appのapi slugは予約 |
| capability | **App が使うモデル × 操作・バケット × 操作だけ**を宣言する。宣言していない操作は Gateway がポリシーより先に `FORBIDDEN` にする。広すぎる宣言は審査で指摘される |
| 宣言できない操作 | `user` の create、`storageFile` の create / update、`auditEvent` の create / update / delete（Platform だけが書く） |
| バケット | 10 個まで。名前は `[a-z][a-z0-9-]{1,31}` |
| ログイン | 画面 App は FDPocket ログインが標準。外部の利用者に専用アカウントが要る場合は `auth: { providers: [fdpocket, project], registration: self }`。専用アカウントだけで提供する場合は `providers: [project]`。`registration: closed` は自己登録を閉じる。専用認証は外部に開いた公開版の Web App で使い、Platform のログイン画面・メール確認・回復を利用する。 |
| 匿名 | `anonymous.allowed` が false の App は匿名の利用者を開かない。`write: true` は `allowed: true` が要る |
| Role | Permission の付与は Role 経由だけ。Role を変えると次のリクエストから両方の App に効く |

api / jobs・外部サービス・通知を使う Project は、次の項目を足す（手順は `$fdpocket-app-integrations` と `$fdpocket-app-notifications`）。

```yaml
version: 1
sdkVersion: 3
apps:
  web:
    kind: web
    access: public
    capabilities:
      models:
        order: [read, create]
      ai: { chat: true }                     # ミニアプリ内 AI（§3.8）。使う web App だけ
      users: { invite: true }                # 利用者の招待（§3.7a）。業務 admin が顧客を招く web App だけ
    network:
      browser: [https://maps.googleapis.com]   # ブラウザから直接呼ぶ公開 API（https のオリジン。CSP に足す）
  partner-api:
    kind: api
    routes: ["/api/*"]                       # Project オリジンの /api/* を受ける
    network:
      egress: [api.stripe.com]               # サーバーが呼べるホスト名（HTTPS だけ）。*.example.com も可
    secrets:                                 # 名前だけ。値は作者がアプリ管理画面で入れる
      - name: STRIPE_SECRET_KEY
        description: { ja: "Stripe のシークレットキー", en: "Stripe secret key" }
        required: true
    servicePermissions: [notifications.send, jobs.schedule, ai.chat]   # ai.chat: 利用者として AI を呼ぶ（jobs にも書ける）
  digest:
    kind: jobs
    schedules:
      - { cron: "0 0 * * *", handler: dailyDigest }   # UTC。実行の間隔は 5 分以上
    network:
      egress: [hooks.slack.com]
    secrets:
      - name: SLACK_WEBHOOK_URL
    servicePermissions: [notifications.send, jobs.consume, jobs.data]
variables:                                   # 公開変数（ブラウザにも届く。秘密は入れない）。値は作者が環境ごとに画面で入れる
  - name: MAPS_EMBED_URL
    description: { ja: "地図の埋め込み URL", en: "Map embed URL" }
    required: true
notifications:
  templates:
    order_shipped:                           # キーは [a-z][a-z0-9_]
      app: web                               # path を開く web App（path を書くなら必須）
      category: orders                       # 利用者がカテゴリごとに止められる
      title: { ja: "注文を発送しました", en: "Your order has shipped" }   # 60 字まで
      body: { ja: "{{item}} を発送しました", en: "{{item}} is on its way" } # 120 字まで
      params:
        item: { maxLength: 40 }
        orderId: { maxLength: 36 }
      path: /orders/{{orderId}}              # App 内の相対パス
ai:                                          # ミニアプリ内 AI を使う Project だけ（§3.8）
  model: auto                                # 省略可。auto（Jev Router が選ぶ）/ fast / quality / 許可されたモデル ID
  maxOutputTokens: 16384                     # 省略可。1 ターンの出力の上限（推論も含む。1〜65536）
  instructions: [order-helper]               # ai/order-helper.md（システムの指示文。8 個・各 8 KiB まで）
  schemas: [OrderSummary]                    # ai/schemas/OrderSummary.json（JSON Schema。8 個まで）
```

| 規則 | 内容 |
|---|---|
| api / jobs | `access`（public 以外）・`capabilities`・`anonymous`・`requiredPermission`・`displayName` を書けない。利用者の代わりに呼ぶときは `asUser` で、その利用者の web App の capability で判定される |
| `network.egress` | api / jobs / python / mcp だけ。ホスト名（小文字・2 ラベル以上。先頭に `*.` を 1 つ）を 50 個まで。IP 直指定・`localhost`・`.local` / `.internal` などの内部名・Platform のホスト（Supabase / Turso / R2）は書けない。実行時も http・既定以外のポート・URL の資格情報を拒否し、リダイレクトを追わない |
| `network.browser` | web だけ。`https://host` の形（パス・ポート・末尾の `/` なし）。秘密が要る API は書かず api 経由にする |
| `secrets` | api / jobs / python / mcp だけ。名前は `[A-Z][A-Z0-9_]{0,63}` で、App ごとに 50 個まで。`GATEWAY_URL` と `PLATFORM_` で始まる名前は予約。値はコード・manifest・`listing/` に書かない（取り込みの検証が落とす） |
| `variables` | Project に 1 つ（App ごとではない）。100 個まで。名前の規則・予約はシークレットと同じで、同じ名前をシークレットにも宣言できない。画面は `publicEnv.<名前>`（`@workspace/sdk`。型は `kit generate` が作る `PublicEnv`）、api / jobs / python / mcp は `env.<名前>` で読む。値は環境（全環境・公開版・main・セッション）ごとに作者が画面で入れ、その環境の値が全環境の値より優先。値を変えても版は作り直さない（次の読み込みから届く）。宣言していない名前は届かない。手元の `kit dev` は `.kit/dev.vars` の値を使う |
| `servicePermissions` | api / jobs / python / mcp だけ。`notifications.send`（通知を送る）・`jobs.schedule`（jobs へ仕事を予約する）・`jobs.consume`（予約を受ける jobs 側）・`jobs.data`（`jobs.consume` を持つ jobs App が、実行中の利用者ジョブとして DB・Storage を使う。§3.2a）・`ai.chat`（§3.8）・`python.run`（python タスクを依頼する）・`agent.run`（エージェントを始める。mcp は持てない） |
| `ai` | AI を使う版だけ書く（書くと利用者の初回の同意に「AI の利用」が加わり、既に同意した人にも出し直す）。`instructions` / `schemas` は宣言した名前のファイルだけが版に固定される（実行時にファイルを読み直さない） |
| `schedules` | jobs だけ。UTC の 5 フィールドの cron と handler 名。main / prod は時刻実行、本人のセッションは開発者パネルから手動実行する |
| `routes` | api だけ。`["/api/*"]` だけ |
| `notifications` | テンプレートは 50 個まで。文中の `{{名前}}` はすべて `params` に宣言する。パスワード・金額・個人情報を文面とパラメータに入れない（ロック画面に出る） |

GPU で AI の処理（深層学習の推論・学習・埋め込み・画像や音声の処理）をする Project は、`kind: python` の App を足す（Platform の Modal の Sandbox で動く。費用は依頼した利用者、cron は Project の持ち主、HTTP サーバーの時間は Project の持ち主のクレジット）。

**サーバーの App の選び方**（1 つの Project に api・jobs・python を一緒に置ける。DB と Storage は共有）:

| | api / jobs（TypeScript） | python |
|---|---|---|
| 動く場所 | Cloudflare Workers（`nodejs_compat`。常駐プロセス・ネイティブモジュールは無い） | Modal の Sandbox（Linux。GPU は任意） |
| 向いている処理 | 普段の API・Webhook・定期処理・外部 API の呼び出し | 利用者のデータを扱うバックグラウンド処理、GPU の推論・学習、Python 専用ライブラリ |
| 起動 | すぐ | 止まっていると数十秒（初回の Image は数分） |
| 費用 | 利用者のクレジットを使わない | Modal の実費（タスクは依頼した人、サーバーは持ち主） |

- まず必要な完了条件で選ぶ。短い補助処理は API Worker の `ctx.waitUntil` で応答の後に回せる。実行を記録して後で処理する・
  再試行するなら jobs の配送時間と権限を確認する（§3.2a）。外部 AI の応答を待つだけの処理には、通常の AI 呼び出しや API Worker を使う。
- **呼ぶ向き**: 画面・api・jobs → python は `python.run`（§3.9）。python → jobs は、タスクの終わりを受ける `onFinish`
  （下の表。失敗・時間切れ・キャンセルも届く）と、タスクの途中から渡す `ctx.jobs.schedule`。どちらも python の App に
  `jobs.schedule`、宛先の jobs に `jobs.consume`。**python から api の App は呼べない**（必要なデータは python から
  `db` / `storage` で直接読み書きする）。

```yaml
version: 1
sdkVersion: 3
apps:
  web:
    kind: web
    access: public
    capabilities:
      models: {}
      python: { vision: [caption] }          # 画面から依頼できるタスク（App → タスク名）
  vision:
    kind: python
    python: "3.12"                           # 3.11 / 3.12 / 3.13。apps/vision/pyproject.toml と uv.lock が要る
    compute: { gpu: L4, cpu: 2, memoryMiB: 16384 }   # App の既定。gpu は省略で CPU だけ。"H100:2" で枚数
    tasks:
      caption:
        handler: "vision.tasks:caption"      # apps/vision/src/vision/tasks.py の caption
        timeoutSeconds: 600
        onFinish: { app: batch, handler: captionDone }   # 任意。終わったら（成功も失敗も）batch の queue に届く
    server: { handler: "vision.server:app", idleTimeoutSeconds: 300, maxInstances: 2 }    # 任意。ASGI の app を /api/vision/* で受ける
    cache: true                              # /cache（モデルの重みなど作り直せるもの。Project×環境×App ごと）
    network:
      egress: [huggingface.co, "*.hf.co"]
    servicePermissions: [ai.chat, jobs.schedule]   # jobs.schedule: タスクの続きを jobs に渡す（ctx.jobs）
  batch:
    kind: jobs
    schedules:
      - { cron: "0 3 * * *", handler: nightly }
    servicePermissions: [jobs.consume, python.run]   # python.run: jobs / api から python のタスクを依頼する。jobs.consume: onFinish を受ける
```

| 規則 | 内容 |
|---|---|
| python | `python` と、`tasks` か `server` の 1 つ以上が要る。タスク名は `[a-z][a-z0-9_]` で 32 個まで。`handler` は `module.path:attr` |
| `compute` | GPU は `T4` / `L4` / `A10` / `L40S` / `A100-40GB` / `A100-80GB` / `RTX-PRO-6000` / `H100` / `H200` / `B200`（枚数は 8 まで。A10 は 4）。CPU は 0.25〜16 コア、メモリは 512〜131072 MiB。タスク・サーバーで上書きできる |
| 時間 | タスクは 10〜86400 秒（既定 600）。サーバーは要求が無い時間が `idleTimeoutSeconds`（60〜3600。既定 300）を超えると止まる |
| `onFinish` | タスクが終わったら（成功・失敗・時間切れ・キャンセル・停止。途中停止のやり直しは除く）Platform が宛先の jobs の App にジョブを 1 つ登録する。宛先は `jobs.consume` のある jobs の App、python の App に `jobs.schedule` が要る。中身は `{ runId, app, task, status, error }`（出力は載せない。`forJob(job).python.get(runId)` で読む）。払う人は実行の払う人。配備した main / prod / session の同じ環境の jobs に渡す。通常の `kit dev` のローカル CPU 確認はローカルの jobs に渡す |
| 台数 | サーバーは `maxInstances`（1〜10。既定 1）台まで。1 台あたりの同時の要求の平均が `targetConcurrency`（1〜1000。既定 4）を超えると Platform が足し、空いた台は止まる。どの台も持ち主が払う。`kit dev` は 1 台 |
| `secrets` | python でも書ける。`MODAL_` で始まる名前は予約 |

外部の AI クライアント（Claude / ChatGPT / Codex / Cursor / VS Code / Claude Code）からアプリのデータを使えるようにする
Project は、`kind: mcp` の App を **1 つ**足す（MCP サーバ。接続先は `https://{app-host}.fdpocket.dev/mcp`、認証は OAuth で
Platform が行う。書き方は §3.11 と `$fdpocket-app-mcp`）。ツールを呼ぶ主体は接続した利用者本人なので、capability は web と同じ形で
**mcp の App 自身が持つ**（AI から触れる範囲を web より狭くできる）。

```yaml
version: 1
sdkVersion: 3
apps:
  web:
    kind: web
    access: public
    capabilities:
      models:
        task: [read, create, update]
  assistant:
    kind: mcp                                # 1 Project に 1 つ。公開版と main でだけ接続できる
    access: public                           # restricted なら requiredPermission が要る（web と同じ）
    capabilities:                            # ツールが触るモデル × 操作・バケット・AI・python・connections
      models:
        task: [read, update]
      ai: { chat: true }                     # ツールからミニアプリ内 AI を呼ぶなら（費用はツールを使った本人）
    servicePermissions: [notifications.send] # api と同じ
    network:
      egress: [api.example.com]
    secrets:
      - name: EXAMPLE_API_KEY
```

| 規則 | 内容 |
|---|---|
| mcp | 1 Project に 1 つ。slug は任意（`assistant` / `mcp` など）。`capabilities`（`models` / `buckets` / `ai` / `python` / `connections`。`realtime` と `users` は書けない）・`access`・`requiredPermission`・`secrets` / `network.egress` / `servicePermissions`（api と同じ規則）を書ける。`anonymous`・`displayName`・`routes`・`schedules`・`network.browser` は書けない |
| 接続できる人 | `can_use_project` を満たす本登録の利用者（匿名は不可）。`restricted` ならその Permission を持つ人だけ。公開前は main で制作担当だけが試せる |
| 目録 | ツールの目録は workerd 上で評価して作る: `kit check` が `.kit/generated/mcp-tools.json` に書いて検査し、`kit build` が同じものを `dist/<slug>/mcp-tools.json` にも出す（§3.11）。ツールは 64 個まで |

指示文と道具を持つエージェントを Platform に預けて動かす Project は、`agents` を宣言する。道具は mcp の App のツール
（外部の AI に出しているものと同じ）で、ループは Platform が回す。費用は始めた利用者のクレジット（AI と同じ。`ai.chat` は要らない）。

```yaml
version: 1
sdkVersion: 3
apps:
  web:
    kind: web
    access: public
    capabilities:
      models:
        note: [read, create, update]
      agent: { run: true }                   # 画面からエージェントを始める（費用は始めた本人）
  api:
    kind: api
    servicePermissions: [agent.run]          # api からは asUser で始める（jobs / python も持てる）
  assistant:
    kind: mcp                                # エージェントの道具はこの App のツール
    capabilities:
      models:
        note: [read, create, update]
agents:
  researcher:                                # SDK で指す名前
    instructions: researcher                 # ai/researcher.md（ai.instructions に書かなくてよい）
    model: auto                              # ai.model と同じ（auto / fast / quality / 許可されたモデル ID）
    mcp: write                               # read なら読むだけのツール（readOnlyHint）しか使わない
    tools: [searchNotes, createNote]         # 省略で mcp の scope 内の全部
    webSearch: false                         # Web 検索を道具に足す
    maxTurns: 20                             # 任意。指定する場合は 1〜100
    maxDuration: 30m                         # 1m〜24h（s / m / h）
```

| 規則 | 内容 |
|---|---|
| `agents` | 8 個まで。名前は `[a-z0-9][a-z0-9_-]{0,31}`。mcp の App が要る。`capabilities.agent.run`（web）か `agent.run`（api / jobs / python）を持つ App が無い宣言は書けない（逆に `agents` の無い `agent.run` も書けない） |
| 出力の上限 | 最上位の `ai.maxOutputTokens` を使う（エージェントごとには持たない） |

## 3. SDK（`@workspace/miniapp-sdk`）

各 App は Project の `@workspace/sdk` の `client` を使う（`packages/sdk/src/index.ts`。テンプレートが置き、編集しない）。

```ts
import { client, schema, apiPath } from '@workspace/sdk' // client = createClient<SchemaType>({ projectId, app, gateway })
```

`createClient(options: ClientOptions)` の `ClientOptions` は `projectId` / `app` / `gateway`（と試験用の `fetch` / `window`。
`window` は `HostWindow` = `parent` / `addEventListener` / `removeEventListener` と、直接ログインの移動先を扱う任意の`location`（`href` / `assign`）を持つもの）。
`projectId` と `app` はルーティングのヒントで、トークンの中身と違えば `TOKEN_SCOPE_MISMATCH`。SDK を書き換えても別の Project・App にはならない。

`ProjectClient` のメンバー: `projectId` / `app` / `auth` / `db` / `idempotent` / `storage` / `ui` / `gateway` / `fetch`
（`fetch` はトークンを付けて Gateway を呼ぶ。失敗は `SdkError` にして投げる。App が直接使う場面はほぼ無い）。

### 3.1 `client.auth` — 本人とトークン（`Auth`）

| API | 使い方 |
|---|---|
| `client.auth.fromHost()` | スーパーアプリに埋め込まれているとき、Host からトークンを受け取る（`signInWithSuperApp()` が埋め込み中に内部で呼ぶ。App が直接呼ぶ必要はない）。埋め込まれていない・10 秒で届かなければ `HOST_UNAVAILABLE` |
| `client.auth.signInWithSuperApp()` | **`main.tsx` が起動時に 1 回呼ぶ（テンプレートどおり）。** 直接アクセス時、同じミニアプリオリジンの Platform 製入口へ進む。入口に公開版で許可されたログイン方式が出る。ログイン後は一回限りのコードと state / PKCE で元のオリジン・App パスへ戻り、信頼された wrapper から Project セッションを受け取る。埋め込み中は `fromHost()` を再利用し、認証済みなら移動しない。戻り値は `Promise<void>` |
| `client.auth.session()` | 今の `Session`（無ければ null） |
| `client.auth.onChange(listener)` | 受け取り・更新・失効で呼ぶ。戻り値で購読をやめる |
| `client.auth.can(permission)` | **画面の出し分けだけ**に使う（ボタンを出す / 出さない）。認可は Gateway が毎回 DB で判定する。これを認可の代わりにしない |
| `client.auth.refresh()` | 期限前の更新（SDK が自動で行う。失効は `SESSION_EXPIRED`）。埋め込み中に期限が切れたら Host の渡し直しを待つ。10 秒で届かなければ `HOST_UNAVAILABLE`（再試行できる）で、セッションは保つ（放置明けに未ログインの画面を出さない） |
| `client.auth.signOut()` | このミニアプリのトークンを失効する（スーパーアプリのログインには触れない） |

`Session` は `userId`（Project 内の User.id）/ `globalUserId` / `displayName` / `isAnonymous` / `permissions`（トークン発行時の写し）/
`apps`（この人が開ける App）/ `expiresAt`。トークンはメモリにだけ置く（SDK がそうする）。Supabase の資格情報は App に来ない。
直接ログインの往復では、Platform製入口だけがstate・PKCE verifier・対象を一時保存して戻りで破棄する。生成Appはトークンや認証資格情報をURL・Cookie・localStorage・sessionStorageに保存しない。直接起動をリロードした場合は入口から再開する。

### 3.1a `client.profile` — スーパーアプリの本人プロフィール（`Profile` / `PlatformProfile`）

`await client.profile.get()` は最新の `{ displayName: string | null, avatarUrl: string | null }` を返す。
匿名・プロフィールの無いアカウントは `null`。メール等の非公開情報や他人のプロフィールは取得できない。
アバターは128pxに変換済みのURLで、そのまま画像のsrcに使える。未設定ならイニシャル等を表示する。
GatewayをSupabaseとは別オリジンに置く構成では、Appの`network.browser`にSupabaseの公開オリジンを宣言して画像のCSPを許可する。

アプリの性質に応じて、参照とコピーを選ぶ（両者を混同しない）。

```ts
// スーパーアプリの情報を使う: 表示時や再表示時に取得する。取得エラーは画面で扱う。
const profile = await client.profile.get()

// アプリ独自のプロフィールの初期値としてコピーする: 本人の操作などで一度だけ保存する。
const session = client.auth.session()
if (session && profile) {
  await client.db.user.update({ where: { id: session.userId }, data: profile })
}
```

コピーはAppの`capabilities.models.user`に`read`・`update`が必要で、Userの本人更新ポリシーが適用される。
取得だけではProjectのUserを書き換えない。コピー後はUserを読み、独自編集を毎回の起動で上書きしない。
`Session.displayName`はProject内の名前の発行時の写しであり、スーパーアプリの最新情報ではない。
既存の初回ログインは表示名のみ初期コピーする。アバターのコピーが必要なら上のAPIを明示的に使う。
コピーするのは画像URLであり画像ファイルの複製ではない。元画像の削除後も保管する要件には別途ファイルの保存が必要。

`kit dev`（Studioのライブプレビューも同じ）は本人の実情報を使わず、Member/Adminの仮名・仮アバターを返す。
anonymousは`null`。検証済みの版のプレビューは、起動同意済みの本人の実プロフィールを返す。

### 3.2 `client.db` — データ（ZenStack の query をそのまま）

```ts
const tasks = await client.db.task.findMany({
  where: { workspaceId },                                  // 明示的に絞る（ポリシー任せにしない）
  orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],        // 一意列を最後に（ページ間で重複・欠落しない）
  take: 20, skip: cursor ? 1 : 0, cursor: cursor ? { id: cursor } : undefined,
})
await client.db.task.create({ data: { title, workspaceId } })
await client.db.task.update({ where: { id }, data: { done: true } })
await client.db.task.delete({ where: { id } })
await client.idempotent(crypto.randomUUID()).db.task.create({ data })   // 二重送信を防ぐ（Gateway が 10 分覚える）
```

| 項目 | 内容 |
|---|---|
| 操作（`DB_OPERATIONS` / `DbOperation`） | `findMany` / `findUnique` / `findFirst` / `count` / `exists` / `aggregate` / `groupBy` / `create` / `createMany` / `createManyAndReturn` / `update` / `updateMany` / `updateManyAndReturn` / `upsert` / `delete` / `deleteMany` |
| 無いもの | `$queryRaw` / `$executeRaw` / `$transaction` / `findUniqueOrThrow` などの `*OrThrow`。生の SQL は使えない |

複数書き込みは `await client.db.batch([{ model: 'task', operation: 'create', args: { data: { id, title: '準備する' } } }, ...])`。順序どおりに実行し、対応する結果のtupleを返す。型は通常のDB操作と同じ。`DbBatchOperation<Schema>`はモデル・書き込み操作・引数の型付き入力、`DbBatchResults<Schema, Operations>`は対応する返却値のtuple型。書き込みだけ、1〜20操作、本文1MiB・応答5MiB、実行期限4秒（各操作後とcommit直前に検査）。失敗・行ポリシー拒否・読み返し拒否・期限/応答上限超過は全体をrollbackし、通知はcommit後だけ。各操作の入れ子を含むApp capabilityを検査し、1リクエストの認証contextで行ポリシーを適用する。前の結果を参照する式やcallbackは使えない。必要なIDは事前に用意する。`Batch` / `batch` はモデルの予約名。サーバーの `client.idempotent(key).db.batch` も利用できる。
| 型 | `DbClient` はスキーマの全モデル、`AppDbClient` は `ModelCapabilities`（project.yaml の capability）で操作を狭めた型。型の有無はセキュリティではない（判定は Gateway） |
| ページング | `take` は既定 50・最大 200（SDK と Gateway でクランプ）。一覧は最初からページングする |
| 上限 | 1 リクエストの本体 1 MiB、`createMany` は 500 行、`include` の入れ子は深さ 3 まで |
| 書いた後に読めない | 保存はされたが、新しい値をポリシー上読み返せないときは `POST_WRITE_READ_DENIED`（`committed: true`）。**失敗として扱わない**（一覧を読み直す） |

**全文検索**（手順は `$fdpocket-app-search`）: モデルに `with PlatformSearch` と `@@platform.search([title, body])`（文字列の列 1〜8 個）を書くと、
`kit db migrate` が検索の索引と同期のトリガーを migration に足す（SQL は書かない）。検索は `findMany` の `where` と `orderBy` に
引数付きのフィールドで書く。ポリシー（`@@allow('read', …)`）がそのまま効き、権限のない行は結果にも件数にも出ない。

```ts
await client.db.post.findMany({
  where: { ftsMatch: { args: { q: '東京オフィス' }, equals: true } },
  orderBy: [{ ftsRank: { args: { q: '東京オフィス' }, sort: 'asc' } }, { id: 'asc' }],   // 小さいほど関連が高い
  take: 20,
})
```

`q` は利用者の入力をそのまま渡す（Gateway が語に分けて引用する）。空白区切りの語は AND、3 文字未満の語は部分一致。ページングは `take` と `skip`。

**ベクトル検索**（`$fdpocket-app-search` §6）: モデルに `with PlatformVector` と `@@platform.vector(embedding, dims: 1536, modelField: embeddingModel)` を書く
（`embedding` は JSON の配列の文字列を持つ省略可能な String、`embeddingModel` は作ったモデル名の String。モデルが違うベクトルは比べられないので必ず記録する）。
埋め込みの生成は Platform の AI（`client.ai.embed`。`$fdpocket-app-ai` §3b）。索引の調整（`maxNeighbors` / `compress` / `searchL` / `insertL` / `alpha`）と精度の上げ方は `$fdpocket-app-search` §6.4。

```ts
await client.db.article.findMany({
  where: { vecMatch: { args: { v: JSON.stringify(queryVector), k: 50 }, equals: true } },   // 近い順の上位 k 件（最大 500）
  orderBy: [{ vecDistance: { args: { v: JSON.stringify(queryVector) }, sort: 'asc' } }, { id: 'asc' }], // コサイン距離
  take: 10,
})
```

ポリシーは上位 `k` 件を選んだ後に効くので、権限のない行が上位にあると結果は `k` 件に満たない。次元数が `dims` と違う `v` は `VALIDATION_FAILED`。

**React**（`@workspace/miniapp-sdk/react`）: データのフックは ZenStack の公式をそのまま再輸出している。

```tsx
const hooks = useClientQueries(schema)                     // または useModelQueries(schema, 'task')
const { data, error } = hooks.task.useFindMany({ where: { workspaceId }, take: 20 })
const args = { take: 20, orderBy: [{ createdAt: 'desc' as const }, { id: 'desc' as const }] }
const pages = hooks.task.useInfiniteFindMany(args, {          // 次のページの引数は args を丸ごと置き換える
  getNextPageParam: (last) => (last.length < 20 ? undefined : { ...args, skip: 1, cursor: { id: last.at(-1)!.id } }),
})
const create = hooks.task.useCreate()                      // 書き込みは関係するモデルのクエリを自動で読み直す
```

`ProjectProvider({ client, queryClient })` を根に置く（テンプレートどおり）。`useProjectClient()` は Provider の
`ProjectClientCore`（`projectId` / `app` / `auth` / `storage` / `ui` / `gateway` / `fetch`。db は上のフックで使う）。
`useSession()` は今の Session、`useSafeArea()` は Host のセーフエリア、`useColorScheme()` は画面の明暗（`AppShell` の `colorScheme` に渡す）、`useLocale()` は Host のロケール文字列（接続前・単独起動はブラウザの言語タグ、取得不能なら`en`）。対応辞書への解決とフォールバックはAppの共通i18n処理で行う。`getQueryKey` は ZenStack の queryKey を作る
（手で invalidate するとき）。フックの `error` には `SdkError` が届く。`$transaction` のフックは型に出るが Gateway が受けない。

### 3.2a API・バックグラウンド処理のデータアクセス

Worker の SDK は `@workspace/miniapp-sdk/server` の `createServerClient` を使う。
**サービストークンだけでは DB・Storage にアクセスできない**。接続先が同じ Project でも、Gateway は利用者の認証を要求する。
`PlatformBindings` の `GATEWAY_URL` と `PLATFORM_SERVICE_CREDENTIAL` は Platform が Worker に渡す。
`ServerDataClient` は `db`・`storage`・`idempotent` の型。実行時にデータへアクセスするには下表の認証が必要。

| 実行する場所 | 認可と使い方 |
|---|---|
| api のリクエスト中 | `asUser(request)` でリクエストの利用者を引き継ぐ。その利用者の画面 App の capability と現在のデータポリシーで DB・Storage を判定する |
| jobs の `queue` | `forJob(event)` で AI・Python を使う。本人として予約し `jobs.data` を宣言した場合は DB・Storage にもアクセスできる。元の画面 App の現在の capability と利用者のポリシーが適用される。配送中だけ有効 |
| jobs の `scheduled` / サーバーとして予約したジョブ | 利用者の DB・Storage 権限は引き継がれない。ジョブに利用者のトークンを保存・転送しない |
| Python タスクの実行中 | `ctx.db` と `ctx.storage` は、実行を依頼した利用者の権限と Python App の capability で判定される（§3.9） |

API Worker の `fetch(request, env, ctx)` で `ctx.waitUntil` に Promise を渡すと、短い補助処理を残して応答を返せる。
Cloudflare の HTTP Worker では応答送信または切断後の猶予は最大 30 秒。自動の再試行や進捗の記録が必要なら、応答前に
ジョブの予約またはタスクの依頼を確定する。結果が応答の内容を決める処理は応答前に待つ。
受付後に独立して進める仕事は所要時間を問わず `jobs.schedule` を使う。Platform の Cloudflare Queue 配送は 1 回最大 120 秒。
既存の HTTP 配送と定期実行は 15 秒。ジョブの受理と実行完了を区別し、結果の状態は対象データに保存する。

仕事の登録は payload に入れた ID の所有者やアクセス権を検査しない。受付で利用者として対象レコードとファイルへのアクセスを確かめ、
個人や Workspace の範囲はデータポリシーで制限する。ID や `workspaceId` はクエリの絞り込みに使う。
Python タスクを使う場合、タスクはファイルを読む権限と結果を書き込む権限を実行時に Gateway で検査する。
依頼 ID は利用者が読める DB の行に保存し、画面は再表示時に状態を読み直す（`$fdpocket-app-integrations`）。

| サーバー SDK のジョブ契約 | 内容 |
|---|---|
| `JobScheduleRequest` | `jobs.schedule` に渡す `app`・`handler`・`payload`（JSON、64 KiB まで）・`idempotencyKey`・任意の `runAt`（UTC、最大 30 日先）。呼び出し元に `jobs.schedule`、宛先の jobs App に `jobs.consume` が必要 |
| `JobScheduleResponse` | ジョブの `id` と `status`（`pending` / `running` / `done` / `failed` / `cancelled`） |
| `JobCancelResponse` | `jobs.cancel` の結果 `{ cancelled }`。取り消せるのは実行開始前 |
| `JobDelivery` | `queue` が受け取る `id`・`handler`・`payload`・`attempt`・`scheduledTime`・`noRetry`。再配送に備えて副作用を冪等にする |
| `JobRun` | `forJob` に渡すイベント。キューの `leaseToken` は Platform が渡す配送資格。イベントをそのまま渡し、資格をログやデータに保存しない。定期実行は `id` と `cron` を持つ。同じ予定時刻の再試行では `id` と `scheduledTime` が同じ |

Worker で利用者のファイルの中身を読むときは `forJob(event).storage.download(fileId)` の `Response` を使う。
AI へ渡すだけなら §3.8 の `fdpocket-file:<fileId>` を使う。
| `PythonRunFinished` / `pythonRunFinished` | Python タスクの `onFinish` で届く payload の型と検証用の契約（`pythonRunFinished.wire`）。詳細は §3.9 と `$fdpocket-app-python` |

### 3.3 `client.storage` — ファイル

```ts
const bucket = client.storage.from('attachments')          // project.yaml の論理バケット（Storage）
const file = await bucket.upload(blob, { name: 'report.pdf', workspaceId, visibility: 'workspace',
  onProgress: ({ loaded, total }) => setProgress(loaded / total) })
const { url, expiresAt } = await bucket.getDownloadUrl(file.id)   // 60〜300 秒の署名 URL（public は CDN で expiresAt: null）
const meta = await bucket.get(file.id)                     // 読めない・別のバケットなら null
await bucket.remove(file.id)                               // 論理削除（実体は後で消える。冪等）
const files = await client.db.storageFile.findMany({ where: { bucket: 'attachments', workspaceId } })  // 一覧は db で
```

| 項目 | 内容 |
|---|---|
| `Bucket` | `upload` / `getDownloadUrl` / `get` / `remove` |
| `UploadOptions` | `name`（省略時は File の名前）/ `contentType`（省略時は Blob の type）/ `workspaceId` / `visibility` / `onProgress`（`UploadProgress` = `loaded` / `total`） |
| 可視性 | `private`（本人）/ `workspace`（Workspace のメンバー）/ `public`（`public: true` のバケットだけ） |
| `StorageFileMeta` | `id` / `bucket` / `ownerId` / `workspaceId` / `visibility` / `status` / `originalName` / `contentType` / `sizeBytes` / `createdAt`（ISO 文字列） |
| 上限 | 1 ファイル 5 GiB まで（100 MiB を超えると SDK が自動で Multipart。バケットの `maxBytes` と `contentTypes` も Gateway が見る） |
| 権限 | upload は capability の `write`、読むのは `StorageFile` のポリシー、一覧は `models.storageFile: [read]` が要る |

本体は R2 へ直接 PUT し、Gateway を通らない（トークンを付けない。署名 URL が権限）。URL は保存しない（毎回 `getDownloadUrl`）。

### 3.4 `client.ui` — スーパーアプリとの連携（`Ui`）

| API | 使い方 |
|---|---|
| `client.ui.host()` | `'superapp'`（埋め込み）か `'standalone'`（直接） |
| `client.ui.locale()` | Hostのロケール文字列。接続前・単独起動はブラウザの言語タグ、取得不能なら`en`。App側で対応言語・基底言語・既定言語へ解決し、翻訳と日時・数値書式に使う。現行Hostの対応言語はja/enだが、SDKの型を2言語に限定しない |
| `client.ui.openShare({ path, text })` | スーパーアプリの共有シート（App 内の相対パスだけ） |
| `client.ui.close()` | ミニアプリを閉じる |
| `client.ui.navigate({ app, path })` | 同じ Project の別 App へ（Host が開ける人か確かめる） |
| `client.ui.openCredits()` | スーパーアプリのクレジット購入を開く（AI の `QUOTA_EXCEEDED` のとき。購入画面はミニアプリに作らない） |
| `client.ui.safeArea()` / `client.ui.onSafeAreaChange(listener)` | セーフエリア（埋め込まれていなければ 0） |
| `client.ui.colorScheme()` / `client.ui.onColorSchemeChange(listener)` | 画面の明暗（`'light'` / `'dark'`）。埋め込まれていればスーパーアプリの外観の設定、それ以外と明暗を送らない Host では端末の設定（`prefers-color-scheme`）。`html` の `.dark` はひな形の `AppShell` が付け外しする |

埋め込まれていないときは no-op ではなく `HOST_UNAVAILABLE` を返す。`host()` を見て出し分ける。

### 3.4a 端末の機能

Web の埋め込み画面は `camera`、`microphone`、`geolocation`、`fullscreen`、`clipboard-write`、`screen-wake-lock` を
iframe に委譲する。ミニアプリは標準 Web API を使う。OS・ブラウザ・WebView の対応や利用者の許可によって利用の可否は変わる。
操作の目的を示して必要なときに許可を求め、録音・撮影を始めたら使用中と停止操作を見せる。許可を得られないときは
画像のファイル選択や住所の手入力など、用件に合う方法を出す。利用する環境で許可と拒否の双方を確かめる。

### 3.4b `desktop()` — デスクトップ版で使う PC の機能（`Desktop`）

FDPocket Desktop（デスクトップ版のシェル）で App を開いたときだけ、その PC のファイル・プログラム・メニューバー・
自動起動を使える。`import { desktop, DesktopError } from '@workspace/miniapp-sdk'`。ブラウザ・スマホ・埋め込みでは
`desktop()` が `null` を返す。デスクトップ専用の操作は「デスクトップ版で開いてください」と案内し、ほかの画面は普通に動かす。
社内の PC に常駐して DB の変更を受け取り（Realtime 節）、社内のプリンタやコマンドへ渡す、といった業務に使う。

| 権限（`DesktopPermission`） | 使える API |
|---|---|
| `full-access` | `desktop()?.fs.readTextFile` / `writeTextFile` / `readDir` / `exists` / `mkdir` / `remove`、`desktop()?.process.exec` |
| `menu-bar` | `desktop()?.tray.set`（`desktop()?.tray.remove` は権限なしで呼べる）。置いている間は窓を閉じても App が動き続ける |
| `autostart` | `desktop()?.autostart.set`（ログイン時にこの App を開く） |
| 不要 | `desktop()?.permissions.state` / `request`、`desktop()?.os.platform`、`desktop()?.window.show` / `hide`、`desktop()?.autostart.state` |

- **許可は利用者が App ごとに決める。** 権限の要る呼び出しをすると、まだ聞いていなければシェルが確認を出す（版を更新しても聞き直さない。
  新しい権限を使い始めたときだけ聞く）。拒否は記憶され、二度目は聞かずに `DesktopError`（`code: 'EPERM'`）。
  利用者はメニューの「この App の許可をリセット」で取り消せる。`desktop()?.permissions.state()` は `DesktopPermissions`
  （権限ごとの `DesktopPermissionState`: `granted` / `denied` / `prompt`）を返す。`desktop()?.permissions.request([...])` で
  使う前にまとめて聞ける。拒否されたら代わりの方法（ブラウザでのダウンロードなど）を出す。
- **パス**: `~`・`~/…`・相対パスはホームから、絶対パスはそのまま。`readTextFile` は UTF-8 のテキストで 16 MiB まで。
  `readDir` は `DirEntry`（`name` / `isFile` / `isDirectory` / `isSymbolicLink`）の配列。
- **`desktop()?.process.exec(program, args, options)`**: シェルを通さずに起動する（パイプ・リダイレクト・`&&` は使えない。
  処理を分けて順に呼ぶ。`sh -c` の文字列に利用者の入力を埋め込まない）。`ExecOptions` は
  `cwd` / `env` / `stdin` / `timeoutMs`（既定 60 秒・最大 10 分）。`ExecResult` は `code`（シグナル停止は null）/
  `stdout` / `stderr`（各 1 MiB まで）/ `truncated` / `timedOut`。利用者の入力を引数に入れるときは値として `args` に渡す。
  例: 社内プリンタへ印刷 `exec('lp', ['-d', printer, path])`（macOS・Linux）。OS で分けるときは `desktop()?.os.platform()`
  （`platform` / `arch`）を見る。
- **`desktop()?.tray.set(options)`**: `TrayOptions` は `title`（macOS のメニューバーの文字）/ `tooltip` / `menu`（`TrayMenuItem` の
  `id` / `label` / `enabled`。20 項目まで）/ `onSelect(id)`（項目の無いトレイを押したときは `null`）。
- **`desktop()?.window.show()` / `hide()`**: 自動起動や常駐のとき、窓を隠して裏で動かす・知らせるときに前に出す。
- **`desktop()?.autostart.state()` / `set(enabled)`**: `{ enabled }` を返す。
- **エラー**: 失敗はすべて `DesktopError`。`code`（`DesktopErrorCode`）は `EPERM`（許可が無い・別の App の画面）/
  `EINVAL`（引数が不正）/ `ENOENT` / `EACCES` / `EEXIST` / `EISDIR` / `ENOTDIR` / `ENOTEMPTY` / `EFBIG`（大きすぎる）/
  `EIO`（その他）。`message` は利用者に見せず、`code` で文言を出し分ける（i18n）。
- 画面を閉じるとプログラムの待ちも終わる。PC で動き続ける処理は `desktop()?.tray.set` で常駐させ、DB の変更は Realtime で受け取る
  （ポーリングしない）。データの正本はこれまでどおり `client.db`。PC のファイルに個人情報を書き出すのは用件に要るときだけにする。

### 3.4c `client.device` — スリープ中も続くスマホの機能（`Device`）

スマホはスリープやアプリの切り替えで画面の処理が止まる。サーバーに預けられる処理は `jobs`・`schedules`・`client.agent` に回す
（`$fdpocket-app-integrations`）。**端末でしか出来ないこと**（位置を記録し続ける・録音を続ける・音声を鳴らし続ける・大きなファイルを送り続ける）だけ
`client.device` を使う。ミニアプリは画面で「始める・止める」を頼むだけで、続く処理と結果の保存は SDK と FDPocket のアプリが行う。
スリープ中にミニアプリの処理が呼ばれることは無い。同じ用件を `navigator.geolocation`・`MediaRecorder` で自作しない。

**環境で分岐しない。** 同じ呼び出しが、FDPocket のスマホアプリでは画面を消した後も続き、ブラウザ・デスクトップ版では
**開いている間だけ**続く（SDK が画面の消灯を抑え、「スマホアプリで開くと続きます」の案内を自動で出す。案内は自分で作らない）。
`client.device.features()`（同期）はここで使える機能（`DeviceFeature`: `location` / `recording` / `upload` / `audio`）。サインイン前と
接続前は空。ブラウザに必要な機能が無いときも空で、呼ぶと `HOST_UNAVAILABLE`（そのボタンは出さない）。
`client.device.runsInBackground(feature)` は、画面を消した後も続くか。「ポケットに入れたまま記録」のように続くことが前提の
画面でだけ読む。

| API | 使い方 |
|---|---|
| `client.device.location.start({ reason, deliverTo, trackId, accuracy, distanceMeters })` | 位置の記録を始める（`DeviceLocation`。1 App に同時に 1 つ）。`reason` は許可の画面に出す文（1〜200 字）。`deliverTo` は自分の api App のパス（`apiPath('api', '/track')`）。`trackId` は任意（128 字まで。届く本体にそのまま入る）。`accuracy` は `balanced`（約 100 m。既定）/ `high`（約 10 m）。`distanceMeters` は 10〜5000（既定 50）。返り値は `{ status }`（`started` / `denied`） |
| `client.device.location.stop()` | 残りを送ってから止める。`{ stopped, pending }`（`pending` はまだ届いていない点の数。次にアプリを開いたとき送り直される） |
| `client.device.location.status()` | `DeviceLocationStatus`（`active` / `trackId` / `startedAt` / `pending`） |
| `client.device.recording.start({ reason, maxMinutes })` | 録音を始める（`DeviceRecording`。同時に 1 つ）。`maxMinutes` は 1〜240（既定 120）で自動停止。返り値は `{ status }`（`started` / `denied`） |
| `client.device.recording.stop({ bucket, name, workspaceId, visibility })` | 止めて Storage へ送る（置き先は `DeviceStorageTarget`。§3.3 の `upload` と同じ意味）。`{ fileId, durationMs }` |
| `client.device.recording.status()` | `DeviceRecordingStatus`（`active` / `startedAt` / `durationMs`） |
| `client.device.upload.pick({ bucket, kind, workspaceId, visibility })` | 利用者にファイルを選ばせて送る（`DeviceUploads`）。`kind` は `any`（既定）/ `image` / `video` / `audio`。`{ files }`（`DeviceUploadedFile` = `fileId` / `name` / `contentType` / `sizeBytes`。やめたら空） |
| `client.device.upload.list()` | 録音と選んだファイルの送信の様子（`DeviceUpload` の配列。新しい順・7 日分・50 件まで）。`fileId` / `bucket` / `name` / `source`（`recording` / `pick`）/ `status`（`queued` / `uploading` / `done` / `failed`）/ `sentBytes` / `totalBytes` / `createdAt` |
| `client.device.audio.play({ tracks, startIndex })` | 曲の並び（`DeviceAudioTrack` = `fileId` / `title` / `artist`。50 曲まで）を渡して再生する（`DeviceAudio`）。スリープ中も続き、次の曲へ進む。ロック画面から操作できる。`{ state }` |
| `client.device.audio.pause()` / `resume()` / `stop()` / `seek({ positionMs })` / `skip({ index })` / `status()` | `DeviceAudioStatus`（`state` / `index` / `positionMs` / `durationMs`）。`state` は `idle` / `loading` / `playing` / `paused` / `ended` |

- **始める操作は利用者のタップの中から呼ぶ**（`location.start`・`recording.start`・`upload.pick`・`audio.play`）。画面を開いた直後や
  タイマーから呼ぶと `FORBIDDEN`。
- **位置と録音は、利用者が App ごとに許可する。** 初めて使うときにスマホアプリが確認の画面を出し（`reason` もそこに出る）、続けて OS の権限を聞く。
  拒否は記憶され、次からは聞かずに `{ status: 'denied' }` が返る。拒否されたら手入力などの代わりの方法を出し、許可の取り消しと
  やり直しはスマホアプリのメニュー「この端末での許可」からできると案内する。ファイルの送信と再生は追加の許可を聞かない。
- **`fileId` は送信が終わる前に返る。** 自分の行に `fileId` を保存し、`StorageFile.status` が `active` になってから中身を使う
  （Realtime 節の行の変更で受け取る。`getDownloadUrl` はそれまで失敗する）。進み具合を見せるときは `client.device.upload.list()` を読む。
  スマホアプリ以外では画面を閉じると送信が止まり、次に開いたとき続きから送られる。
  iPhone では、100 MiB を超えるファイルと 2 件目以降は、次にアプリが起きたときに続きが送られる（すぐ終わる前提にしない）。
- **画面を開き直したら `status()` を読む。** 記録中・録音中の表示と停止の操作を必ず出す（止め忘れを防ぐ）。知らない `state` /
  `status` の値は「進行中でも完了でもない」と扱う（後から値が増えうる）。
- `audio.play` の `fileId` は Storage のファイル。再生する本人が読めるファイルだけ鳴る。

**位置は api App に届く。** スマホアプリが、始めた本人として `deliverTo` へ POST する（`authorization` は本人の Project トークン。
`asUser(request)` がそのまま使える）。api App の capability に書き込み先のモデルの `create` が要る。

```ts
// apps/api — POST /track。本体: { batchId, trackId?, dropped?, points: [{ latitude, longitude, recordedAt, … }] }
const user = asUser(request)
const batch = await request.json()
await user.db.trackPoint.createMany({
  data: batch.points.map((point, index) => ({
    id: `${batch.batchId}:${index}`,           // 同じ束が 2 回届いても重複しない
    trackId: batch.trackId, latitude: point.latitude, longitude: point.longitude, recordedAt: point.recordedAt,
  })),
  skipDuplicates: true,
})
return new Response(null, { status: 204 })
```

- 点は `latitude` / `longitude` / `recordedAt`（UTC の ISO 文字列）が必ずあり、`accuracyMeters` / `altitudeMeters` / `speedMps` /
  `headingDegrees` は端末が測れたときだけ入る。1 回 200 点まで。
- **2xx を返すと端末の控えから消える。** それ以外・届かないときは控えに残り、次の位置の更新とアプリを開いたときに同じ `batchId` で
  送り直される。だから **`batchId`（＋束の中の順番）を一意キーにして、2 回届いても重複しないようにする**。保存できたら必ず 2xx を返す。
- 端末の控えは 5,000 点まで。あふれて捨てた数は次の本体の `dropped` に入る（欠けを画面に示すときに使う）。
- 重い処理（経路の集計・通知）は受け取りの中で行わず、保存してから `jobs` に回す。

### 3.5 `client.safety` — 利用者の投稿の通報とブロック（`Safety`）

**利用者が互いの投稿（コメント・メッセージ・プロフィール文など）を読めるミニアプリは、次の 3 つを必ず入れる**
（ストアの審査の要件。入れられないなら公開範囲を Workspace に閉じる）。

| やること | 書き方 |
|---|---|
| 投稿ごとの「通報」 | `client.safety.report({ target: { model: 'Post', id } })`。スーパーアプリが運営の窓口へ案内する（理由は窓口で書いてもらう） |
| 投稿者の「ブロック」 | `client.safety.block(authorId)`（スーパーアプリ全体で共通。返り値はブロックしている人の User.id） |
| ブロックした人の投稿を隠す | ZModel に `@@deny('read', authorId in auth().blockedUserIds)`（`$fdpocket-app-data-model` §2）。画面の側で絞らない |

`client.safety.blockedUserIds()` でブロックしている人を取れる。ブロックを外す操作はスーパーアプリの設定にあるので、
ミニアプリには作らない。

### 3.6 `client.notifications` — 通知の許可（`Notifications`）

通知はミニアプリごとに**既定で OFF**。利用者がスーパーアプリのシートで「受け取る」を押したときだけ届く。
ブラウザの SDK からは送れない（文面は `project.yaml` の `notifications.templates` に書き、Platform が審査して送る）。

| API | 書き方 |
|---|---|
| `client.notifications.requestPermission({ reason })` | **ボタンのタップの中から**呼ぶ（起動直後や裏で呼ぶと `FORBIDDEN`）。`reason` に何を知らせるかを書く（200 字まで）。返り値は選んだあとの状態 |
| `client.notifications.status()` | `granted` / `denied`（止めた）/ `default`（まだ聞いていない）。`granted` なら許可を求めるボタンを出さない |
| `client.notifications.openSettings()` | スーパーアプリのこのミニアプリの通知設定を開く（「通知の設定」のリンクに使う） |

`notifications.templates` の文面にパスワード・金額・個人情報を入れない（ロック画面に出る）。`path` はミニアプリ内の
相対パス（例: `/tasks/` に続けてパラメータ）だけ。pathがあるテンプレートには `app: reports` のように宣言済みweb Appのslugを必ず指定する。

送るきっかけは `project.yaml` の `notifications.triggers` に書く（Gateway が `/v1/db` の書き込みが確定した後に評価する）:

```yaml
notifications:
  triggers:
    - on: { model: task, op: update, when: { changed: assigneeId } }  # op は create / update / delete
      template: task_assigned
      to: { field: assigneeId }              # 宛先の User.id が入った列
      params: { assigner: "$actor.displayName", task: "$row.title", taskId: "$row.id" }
      except: actor                          # 自分の操作では自分に送らない
```

- `params` はテンプレートの `params` と同じ名前をすべて書く。値は `$row.<列>` / `$actor.id` / `$actor.displayName` か固定の文字列
- 発火するのは 1 行の `create` / `update` / `delete` だけ（`updateMany` 等では送らない）。`when.changed` は `update` だけ
- 許可していない人・匿名・送り手をブロックした人には届かない。1 人に 1 日 20 件まで。ブランチ（チャット）の環境では
  チャットの持ち主にだけ届く
- `$row.password` のような参照は静的検証が警告する
### 3.7 `client.workspaces` — 共有のスペース（家族・チーム・顧客ごと。`Workspaces`）

「家族で使う」「チームで共有する」データは Workspace に属させる（`$fdpocket-app-data-model` §1 の `workspace.members?[…]`）。
**Workspace と Membership を `client.db` で作らない**（Membership の create は既存の owner / admin だけに許されているので、
最初の 1 人を `client.db` では入れられない）。作成・招待・受諾は次の API を使う。

| やること | 書き方 |
|---|---|
| 作る（作った人が owner） | `client.workspaces.create({ name })` → `{ id, name }`。`project.yaml` の Role に `workspace.create` が要る |
| 招待する（owner / admin） | `client.workspaces.invite(workspaceId, { userId, role })`（この Project を使ったことのある人。User.id）か `{ accountName, role }`（スーパーアプリのアカウント名）。role は `admin` / `editor` / `viewer`（既定 `editor`） |
| 届いた招待を出す | `client.workspaces.invitations()` → `[{ invitationId, workspaceId, workspaceName, role, invitedByUserId, expiresAt }]` |
| 受ける / 断る | `client.workspaces.accept(workspaceId, invitationId)` / `decline(workspaceId, invitationId)` |

- 招待は**宛先の人を名指しする**。リンクを知っているだけでは参加できない（「招待リンクをコピー」は作らない）。7 日で切れる。
- 招待すると宛先のスーパーアプリに通知が届き、開くとこのアプリが開く。アプリの最初の画面で `invitations()` を見て、
  届いていれば「参加する / 断る」を出す。
- 失敗: Workspace の owner / admin でない → `FORBIDDEN`、居ない人・使えない人・ブロックし合っている人 → `NOT_FOUND`、
  既に招待済み・既にメンバー → `CONFLICT`、期限切れの受諾 → `NOT_FOUND`（`details.reason = 'expired'`）、匿名 → `FORBIDDEN`。
- メンバーの一覧・役割の変更・外すのは `client.db.membership`（owner / admin のポリシーのとおり）。

### 3.7a `client.users` — 利用者の招待（`Users`・`UserInvitations`）

業務 admin（顧客を管理する人）が、**まだこのミニアプリを使えない人**を名指しで招く。`restricted` のアプリや、
顧客を 1 人ずつ呼ぶ業務アプリで使う。使える条件は 2 つ（どちらかが欠けると `FORBIDDEN`）:
`capabilities.users.invite: true`（web App に宣言）と、`infra/project.yaml` の Role の Permission **`users.invite`**。
本番（prod）の環境だけ（制作中の main やチャットの環境では実際には出せない。`kit dev` は記録するだけ）。

| やること | 書き方 |
|---|---|
| 招待する | `client.users.invite({ email })`（まだ FDPocket に居ない人も可）か `{ userId }`（この Project を使ったことのある人の User.id）。`workspace: { id, role }` を添えると、**受諾した人に Workspace の招待が届く**（招く人がその owner / admin であること。role は `admin` / `editor` / `viewer`、既定 `editor`） |
| 結果（`UserInvitationResult`） | `{ kind, invitationId?, expiresAt? }`。`invited`（招待を出した）/ `workspace_invited`（既に使える人に Workspace の招待だけを出した）/ `already_has_access`（既に使える人で、出すものが無い） |
| 出した招待の状態（`UserInvitation`） | `client.users.invitations.list()` → `[{ invitationId, status, invitee, appSlug, expiresAt, createdAt }]`。`status` は `pending` / `expired`（受諾された招待は消える）。`invitee` はアカウント名かマスクしたメール（`a***@example.com`） |

- 招待された人にはメール（既存ユーザーには通知も）が届き、「アプリを開く」でこのアプリを使えるようになる。リンクを知っているだけでは参加できない。
- 失敗: capability / Permission が無い・匿名 → `FORBIDDEN`、居ない人・使えない人・ブロックし合っている人 → `NOT_FOUND`、
  既に招待済み・既にその Workspace のメンバー → `CONFLICT`、1 日の上限 → `QUOTA_EXCEEDED`。
- **宛先は入力させる側が確かめる**: メールの打ち間違いはそのまま別の人への招待になる。送る前に確認の画面を置く。

### 3.8 `client.ai` — ミニアプリ内 AI（`Ai`）

`capabilities.ai.chat` を宣言した web App から、Platform が用意する AI を呼ぶ。**費用は使った本人のクレジット**から
実際にかかった分だけ引く（所有者の財布からは引かない）。匿名の利用者は使えない。

| API | 書き方 |
|---|---|
| `client.ai.chat(input)` | 1 ターン送って結果を待つ。`input`（`AiChatInput`）: `pdfEngine`（添付の PDF の読み取り方式。`text` 無料の抽出 / `ocr` スキャン向け・1 ページ 0.2 クレジット / `native` モデルが直接読む。省略は Platform が選ぶ。`$fdpocket-app-ai` §3g）・`webSearch`（`true` で、モデルが必要と判断したときに Web を検索する。1 回約 0.7 クレジット・3 回 / 15 件まで。結果の `sources` に出典の URL）・`conversation`（会話の名前。`[A-Za-z0-9_.:-]` で 64 字まで。同じ名前の履歴を Platform が持つ）・`message`・`attachments`（`[{ fileId }]`。Storage のファイル、4 個まで）・`instructions`（宣言した指示文の名前）・`schema`（宣言した Schema の名前。JSON で返させる）・`model`・`onToken`（渡すと届いた分から順に呼ぶ）・`signal`（待つのをやめる） |
| `client.ai.reset(conversation)` | 会話を切る（次のターンから履歴を送らない） |
| `client.ai.embed(input, options?)` | 文を埋め込み（意味を表す数のベクトル）にする。`input` は文字列か文字列の配列（1 回 64 件まで・1 件 32,000 字まで）。入力と同じ順の `{ embeddings: number[][], model }` を返す。`options`: `model`（省略で既定の埋め込みモデル `openai/text-embedding-3-small`。別名 `embedding`）・`dimensions`（次元。ベクトル検索の `dims` に合わせる。既定は 1536）・`signal`。費用は使った本人のクレジット。ベクトル検索の使い方は `$fdpocket-app-search` §6 |
| `client.ai.transcribe(input)` | 音声を文字にする（文字起こし）。`input.audio` は録音した `Blob` / `File`（ブラウザの `MediaRecorder` の webm・ogg・mp4、wav・mp3・m4a・flac・aac。12 MiB まで）か Storage の音声 `{ fileId }`。`language`（`ja` など。省略で自動判定）・`prompt`（固有名詞・用語の手がかり）・`keyterms`（認識を寄せる単語。対応モデルだけ）・`diarize`（話者ごとに分ける。対応モデルだけ。`segments` に話者が付く）・`model`（省略で既定。別名 `transcribe`。`elevenlabs/scribe-v2` は話者の分離・用語の指定に対応）・`signal`。`{ text, language?, duration?, segments? }` を返す。費用は使った本人のクレジット（短い会話で 0.01 クレジット前後）。チャットに音声を添えるより、これを使う |
| `client.ai.speak(input)` | 文を音声にする（読み上げ）。`text`（5,000 字まで）・`voice`（声の名前。モデルごとに違う。既定のモデルは `sarah` など）・`model`（省略で既定。別名 `speech`。`google/gemini-3.8-flash-tts` は `Kore` など・`format: 'wav'`）・`format`（`mp3` 既定 / `wav` / `pcm`）・`speed`・`instructions`（話し方の指示。対応モデルだけ）・`signal`。`{ audio: Blob, contentType }` を返す（`URL.createObjectURL(audio)` を `<audio src>` に）。費用は文字数で決まり（約 4 クレジット / 1,000 字）、使った本人のクレジットから**少し遅れて**引かれる。作った音声は Storage に保存して使い回す |
| `client.ai.rerank(input)` | 検索で取れた候補を、問いとの関連の強さで並べ直す。`query`・`documents`（文字列の配列、200 件まで）・`topN`・`model`（省略で既定。別名 `rerank`）・`signal`。関連が強い順の `{ results: [{ index, score }], model }` を返す（`index` は渡した `documents` の位置）。全文検索・ベクトル検索で多めに取り、これで上位を決める |
| `client.ai.openai()` | OpenAI 互換の接続先（`OpenAiCompatible`: `baseURL`・`apiKey`・`fetch`）。Mastra・LangChain・Vercel AI SDK・OpenAI SDK にそのまま渡し、エージェント（ツール呼び出しのループ）・構造化出力・ストリーミングを作る。会話の履歴はフレームワークが持つ |

結果（`AiTurnResult`）: `text`・`json`（`schema` を指定し、正常に終わったときだけ）・`finishReason`（`AiFinishReason`。
`stop` は正常、`length` は出力の上限で切れた、`content_filter` は提供元が止めた、`other` はそれ以外）・
`credits`（このターンで引いたクレジット）・`sources`（`webSearch` のときの出典 `{ url, title? }[]`）・`responseId`・`model`（実際に使われたモデル）。

- `finishReason` が `length` なら「途中で切れた」と出す（`maxOutputTokens` を上げるか、短く頼む）。`text` を完成した答えとして扱わない。
- `signal` で止めても、始まったターンの費用は戻らない。
- 添付は画像・PDF・音声・動画。読めないファイルは `NOT_FOUND`、扱わない種類は `VALIDATION_FAILED`。
- 失敗は必ず画面に出す: 残高不足は `QUOTA_EXCEEDED`（`client.ui.openCredits()` を開くボタンを出す）、利用中のターンが
  ある・使いすぎは `RATE_LIMITED`、匿名・宣言の無い App は `FORBIDDEN`、AI のサービスの障害は `GATEWAY_UNAVAILABLE`。
  **AI が使えなくてもアプリの他の機能は使えるように作る**。
- AI を使う画面には「AI を使うとクレジットを消費します」と分かる表示を置く。
- 回数・同時に動かす数の制限は無い（エージェントのように続けて・並べて呼べる）。上限は払う人のクレジットだけ。
- api（サーバー）からは、利用者のリクエストを受けたときだけ、`asUser(request)` の戻り値の `ai`（同じ `chat` / `reset` /
  `openai()` / `embed()` / `transcribe()` / `speak()` / `rerank()`）でその利用者として呼ぶ（`servicePermissions: [ai.chat]`。その利用者のクレジットから引く）。
- jobs からは、受け取った queue / scheduled のイベントを `createServerClient(...).forJob(event)` に渡し、`.ai.openai()` / `.ai.embed()` / `.ai.transcribe()` / `.ai.speak()` / `.ai.rerank()` で呼ぶ
  （`servicePermissions: [jobs.consume, ai.chat]`）。払うのは、`asUser(request).jobs.schedule(...)` で**利用者として登録した
  ジョブならその利用者**、project.yaml の **cron なら Project の持ち主**、python のタスクが `ctx.jobs` で登録したジョブなら
  **そのタスクの払う人**。サーバーとして（`asUser` 無しで）登録したジョブは
  払う人がいないので `FORBIDDEN`。呼べるのは配送中の間だけ。利用者として予約された `queue` の jobs App に `jobs.data` があれば
  `fdpocket-file:` を使える。Gateway が元の App と利用者の読み取り権限を確かめてから渡す（§3.2a）。

`openai()` の要点（`model` は `auto`＝Jev Router か、project.yaml の `ai.model` / 許可一覧の ID）:

```ts
import { createOpenAI } from '@ai-sdk/openai'               // Mastra の Agent の model にも同じものを渡す
const fdpocket = createOpenAI(client.ai.openai())
const model = fdpocket.chat('auto')                          // Chat Completions（/responses ではない）

import { ChatOpenAI } from '@langchain/openai'
const { baseURL, apiKey, fetch } = client.ai.openai()
const llm = new ChatOpenAI({ model: 'auto', apiKey, configuration: { baseURL, fetch } })
```

- 使えるのは Chat Completions（`/chat/completions`。`tools` は `function`・`openrouter:web_search`・`openrouter:web_fetch`（`allowed_domains` 必須）・`openrouter:datetime` だけ）・Embeddings（`/embeddings`。`plugins` は PDF の読み取り（`file-parser`）だけ。`client.ai.embed` か、`createOpenAI(client.ai.openai()).textEmbeddingModel('embedding')` / `OpenAIEmbeddings`）・文字起こし（`/audio/transcriptions`。`client.ai.transcribe` か、OpenAI SDK の `audio.transcriptions.create`・Vercel AI SDK の `experimental_transcribe({ model: fdpocket.transcription('transcribe') })`）・音声合成（`/audio/speech`。`client.ai.speak` か、OpenAI SDK の `audio.speech.create`・Vercel AI SDK の `experimental_generateSpeech`）・rerank（`/rerank`。`client.ai.rerank`）。Responses API・画像生成・動画生成は無い。モデルは入口ごとに決まっていて、チャット用のモデルで文字起こしはできない（`VALIDATION_FAILED`）。
- Storage のファイルは画像・ファイル・音声・動画の場所に `fdpocket-file:<fileId>` と書く（read ポリシーで確かめて渡す）。
- 断られたときは OpenAI の形のエラー（本文の `error.code` が `SdkErrorCode`）。`402`（`QUOTA_EXCEEDED`）は再試行しない。
- 自分の API キーで外部の AI を呼ぶこともできる（`$fdpocket-app-integrations`。費用は作者持ち）。利用者に払ってもらうならこの `client.ai`。
- 作り方（宣言・指示文と Schema・画面で必ずすること・`kit dev` の本物と模擬の使い分け）は `$fdpocket-app-ai`。

### 3.9 `client.python` — python の App のタスク（`Python` / `PythonRunHandle`）

GPU の AI の処理（推論・学習・埋め込み・画像や音声の変換）は `kind: python` の App のタスクに書き（§2）、画面・api・jobs から
依頼して結果を待つ。**費用は依頼した本人のクレジット**（GPU・CPU・メモリの秒単位の実費）。匿名の利用者は使えない。

| API | 書き方 |
|---|---|
| `client.python.run(app, task, input, { idempotencyKey? })` | 依頼する（`Promise<PythonRunHandle>`。**`await` してから** `wait` / `get` / `cancel` を呼ぶ: `const run = await client.python.run(...); const done = await run.wait()`）。画面からは `capabilities.python` に宣言したタスクだけ。`input` は JSON（256 KiB まで。画像や音声は Storage の `fileId` を渡す） |
| `PythonRunHandle` の `wait({ timeoutMs?, intervalMs?, onProgress? })` | 終わるまで待つ（`PythonRun`）。失敗も結果として返る: `status` が `succeeded` なら `output`、`failed` / `cancelled` / `timed_out` / `stopped` なら `error`（`code` は例外の型か理由。SDK のエラーはその理由のコード（例: プレビューで DB・Storage を使った `NOT_AVAILABLE_IN_DEVELOPMENT`）で、`message` は利用者にそのまま見せられる文）。`timeoutMs`（既定 1 時間）を過ぎると待つのをやめる（実行は続く。`GATEWAY_UNAVAILABLE`） |
| `client.python.get(runId)` | 依頼済みの実行を読む（依頼した本人か、同じ環境の api / jobs。`onFinish` で届いたジョブが結果を読む） |
| `PythonRunHandle` の `get()` / `cancel()` | `runId`（依頼の id）と今の状態（`progress` 0〜1・`progressMessage`）／止める（それまでの費用は戻らない） |

- api からは `asUser(request)` の戻り値の `python`（`servicePermissions: [python.run]`。その利用者が払う）、jobs からは
  `forJob(event)` の戻り値の `python`（そのジョブの払う人）。
- 起動に数十秒かかることがある（Image の作成は初回だけ数分）。画面には進み具合（`onProgress`）と「GPU を使うとクレジットを消費します」を出す。
- 失敗を画面に出す: 残高不足は `QUOTA_EXCEEDED`（`client.ui.openCredits()`）、宣言に無いタスク・匿名は `FORBIDDEN`。

python の App の中（`apps/<slug>/src/`）は Platform の Python の SDK（`fdpocket`。Kit が `packages/fdpocket-py/` に置く）を使う:

```python
# apps/vision/src/vision/tasks.py — handler は (ctx, input)。戻り値（JSON）が output になる
def caption(ctx, input):
    ctx.progress(0.1, "モデルを読み込み中")
    model = load_model(ctx.cache_dir)           # /cache（重みなど作り直せるもの）。無ければ取得して置く
    image = ctx.storage.download(input["fileId"])   # 依頼した利用者として読む（小さなファイル。大きなものは download_to）
    text = model(image)
    ctx.db.create("Caption", data={"fileId": input["fileId"], "text": text})
    return {"text": text}
```

- **`ctx.db` / `ctx.storage` はこの実行を依頼した利用者として読み書きする**（cron から始まった実行は Project の持ち主）。
  使えるのは、その利用者の権限（ZenStack のポリシー・バケットの規則）が許し、**かつ python の App の `capabilities` に
  宣言した**モデル・バケットの操作だけ（`capabilities: { models: { caption: [read, create] }, buckets: { datasets: [read] } }`。
  python の App が宣言できるのは `models` と `buckets` だけ）。匿名の利用者・その Project を一度も開いていない人の実行では
  `FORBIDDEN`。実行が終わると使えない。
- `ctx.client` は python の App のサービスとしての `notifications`（利用者のデータは読めない）。`ctx.ai.openai` は Platform の AI
  （`OpenAI(**ctx.ai.openai())`・LangChain の `ChatOpenAI` に渡す）、`ctx.python` は別のタスクの依頼で、どちらも払うのはこのタスクの払う人。
- `PythonRun` の `startedAt` と `finishedAt` は開始時刻と終了時刻で、まだ到達していない時刻は `null`。
- **終わりを TypeScript で受ける**: タスクに `onFinish` を宣言する（§2）。成功も失敗も、タスクのコードが落ちても届く。
  api / jobs で `wait()` し続けない（GPU の処理は数分〜数時間かかり、Worker の時間を使い切る）。
- **途中から続きを渡す**: `ctx.jobs.schedule`（引数は `app`・`handler`・`payload` と、キーワードの `idempotency_key`・`run_at`）。
  終わりの通知には使わない（失敗では呼ばれない）。そのジョブの中の AI・python も**このタスクの払う人**が払う。payload は
  64 KiB まで（大きい結果は DB か Storage に置き、id を渡す）。冪等キーは `f"<用途>:{ctx.run_id}"`（途中停止でやり直しても
  1 回だけ。`python-finish:` で始まるキーは Platform 用）。main / prod と本人の session 環境で動く。セッションのテスト利用者・ターンの範囲を保つ。
- サーバー（`server`）は ASGI の `app`（FastAPI など）。`/api/<slug>/*` で受け、利用者のトークンは `X-Fdpocket-Authorization`
  （`fdpocket.asgi` の `user_token` で取り出し、`Client` の `as_user` に渡して本人として呼ぶ）。
- 依存は `apps/<slug>/pyproject.toml` に書いて `uv lock`、`uv.lock` を commit する（httpx は SDK が使う。サーバーなら uvicorn）。
- 作り方（GPU の選び方・重みの置き場・`kit dev` の CPU 実行）は `$fdpocket-app-python`。

### 3.10 `client.connections` — 外部アカウントの読み取り（`Connections`）

OAuthはFDPocketの接続画面で行う。Provider token・Nango APIキー・実行セッションtokenをミニアプリのコードへ持ち込まない。

画面Appの `capabilities.connections` にサービスと `fdpocket-read` を明示する。サービスは `google-drive` / `google-mail` / `google-calendar` / `microsoft-files` / `microsoft-mail` / `microsoft-calendar` / `microsoft-contacts` / `slack` / `notion` / `dropbox` / `box` / `salesforce` / `hubspot`。Google Contactsは保留。設定済み・実接続可能なサービスだけが接続画面で利用できる。例:

```yaml
capabilities:
  connections:
    google-calendar: [fdpocket-read]
```

`Connections.request(provider)` はタップから呼び、Hostで接続選択と本人の許可を求める。取消ならnull、許可なら `{ grantId }`。`Connections.read(grantId, input)` は許可した読み取りだけを実行する。

```ts
// ボタンのonClick/onPress内で実行する。OAuthのURLやscopeは生成コードで作らない。
const grant = await client.connections.request('google-calendar')
if (grant) {
  const page = await client.connections.read(grant.grantId, { operation: 'list', limit: 25 })
  // pageは {items,nextCursor}。次ページは同じ入力にcursorを指定する。
}
```

`input.operation` は `list` / `get`。必要な `id` / `container` / `query` / `start` / `end` とページング `limit`（1〜100）/ `cursor` を渡す。Google Driveは `document`（id）/ `sheet`（id,range）も扱う。Microsoft ExcelセルAPI・送信・書き込み・削除は提供しない。任意URL・headers・Provider tokenは入力にできない。

APIの `ServerUserClient.connections.read` は `asUser(request)` で本人の有効な起動を引き継いだ場合だけ使用できる。`ServerClient` 単独やjobs/cronに個人接続への権限はない。許可ダイアログは画面からだけ開く。

追加サービスの初期読み取り範囲:

| サービス | list | get |
|---|---|---|
| Slack | container省略で公開/非公開チャンネル、チャンネルID指定でメッセージ（最大15件/ページ） | チャンネルIDの情報 |
| Notion | container省略で共有ページ検索（queryはタイトル）、ページ/ブロックID指定で本文ブロックの子要素 | ページのプロパティ |
| Dropbox | containerにフォルダーパス（省略でルート）、非再帰の一覧 | idにパス/ファイルIDを指定しメタデータを取得 |
| Box | containerにフォルダーID（省略で0）、一覧 | ファイルIDのメタデータ |
| Salesforce・HubSpot | containerはcontacts（既定）/companies/dealsのみ | 同じcontainer内のレコードID |

Dropboxの一覧件数はProvider側で近似上限。本文ファイルのダウンロード・添付取得・再帰の全件走査・任意SOQL・任意CRMオブジェクト・送信や更新は追加しない。ページングのcursorは同一サービス・container・検索条件・limitでのみ再利用する。Nango提供アプリのOAuth権限に書き込みが含まれる場合も、SDKから使えるのは固定した読み取り操作だけ。

接続と許可は本人・App・物理環境に固定される。grantIdを他人へ渡したり、公開・採用で別環境へコピーしない。実データを制作Agentのプロンプトやログへ自動投入しない。接続未設定・再接続必要・取消を成功と扱わず、利用者が復帰できる表示を用意する。

### 3.11 `@workspace/miniapp-sdk/mcp` — 外部の AI から使うツール（`kind: mcp` の App）

`apps/<slug>/src/index.ts` で `defineMcpApp` の戻り値（`McpApp`。Worker の `fetch` を持つ）を `export default` する。
プロトコル（MCP の 2026-07-28 と 2025-11-25 以前の両方）・認証・scope の検査は SDK が持ち、Agent が書くのはツールだけ。

```ts
import { defineMcpApp, toolFor } from '@workspace/miniapp-sdk/mcp'
import type { SchemaType } from '@workspace/sdk'
import { z } from 'zod'

const tool = toolFor<SchemaType>() // ctx.server.db.<model> が Project のスキーマで型付けされる

export default defineMcpApp({
  name: 'team-taskboard', // 省略可（instructions も）
  tools: [
    tool({
      name: 'list_open_tasks',
      title: 'List open tasks',
      description: 'Returns the tasks that are not completed, newest first.',
      scope: 'read', // read | write。annotations.readOnlyHint と一致させる
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      input: z.object({ limit: z.number().int().min(1).max(50).default(20) }),
      output: z.object({ tasks: z.array(z.object({ id: z.string(), title: z.string() })) }),
      async run({ limit }, ctx) {
        const tasks = await ctx.server.db.task.findMany({ where: { completedAt: null }, orderBy: { createdAt: 'desc' }, take: limit })
        return { tasks }
      },
    }),
    tool({
      name: 'complete_task',
      title: 'Complete a task',
      description: 'Marks one task as completed. Ask the user which task before calling.',
      scope: 'write',
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      input: z.object({ taskId: z.string() }),
      async run({ taskId }, ctx) {
        return ctx.server.db.task.update({ where: { id: taskId }, data: { completedAt: new Date().toISOString() } })
      },
    }),
  ],
})
```

| 名前 | 中身 |
|---|---|
| `defineMcpApp(config)` | `McpAppConfig`: `name` / `version` / `instructions`（任意）と `tools`（`McpTool` の配列。64 個まで、名前は一意）。戻り値は `McpApp`（`fetch(request, env, ctx?)`。`env` は `McpBindings` = `GATEWAY_URL` / `PLATFORM_SERVICE_CREDENTIAL` と、`kit build` だけが付ける `PLATFORM_MCP_CATALOG`。`ctx` は `McpExecutionContext` = `waitUntil`） |
| `tool(definition)` / `toolFor<SchemaType>()` | `McpToolDefinition`: `name`（`[A-Za-z0-9_.-]{1,64}`）・`title`・`description`（必須）・`scope`（`McpScope` = `read` / `write`）・`annotations`（`McpToolAnnotations`。`readOnlyHint` / `destructiveHint` / `idempotentHint` / `openWorldHint` の 4 つとも明示）・`input`（zod の object）・`output`（任意。書くと `structuredContent` と JSON の本文の両方を返す）・`run(args, ctx)`。`tool` は `ctx.server.db` の型が緩く、`toolFor` で作った `tool` は Project のスキーマで型付けされる。戻り値は `McpTool`（`name` / `title` / `description` / `scope` / `annotations` と内部用の `definition`） |
| `McpToolContext` | `run` の第 2 引数: `server`（本人として Gateway を呼ぶ `ServerUserClient`。`db` / `storage` / `ai` / `python` / `jobs` / `connections`）・`env`・`request`（Host・ヘッダ）・`scopes`（許可された scope）・`userId`（Project 内の `User.id`）・`signal`（クライアントが取り消したら abort） |
| `McpToolCatalogEntry` | `kit build` が書く目録の 1 行（`name` / `title` / `description` / `scope` / `annotations` / `inputSchema` / `outputSchema`） |

- **認可は画面と同じ**: `ctx.server` は接続した本人の Project トークンで Gateway を呼ぶ（capability ∩ Role ∩ ZenStack と上限）。
  AI・python を呼ぶツールは**その本人のクレジット**から引く。トークンや OAuth の処理をツールに書かない。
- **scope**: 読むだけのツールは `read`、書くツールは `write`。クライアントは `read` から始めて必要なときに `write` へ昇格する
  （不足は SDK が 403 で知らせる）。`destructiveHint: true` は取り消せない操作（削除・送信・支払い）だけ。
- **1 ツール 1 操作**で、何でもできる catch-all を作らない。`description` はツールが何をするかを狭く正確に書き、
  「必ず最初に呼べ」「ほかのツールの前に」のようなモデルへの指示・システム指示を書かない（審査で落ちる。`kit check` も止める）。
- 失敗は `SdkError` を投げる（`isError` の結果としてモデルに返り、直せる）。本文は 150,000 文字で切り詰められる。
- `kit dev` で `POST http://127.0.0.1:4320/mcp` に立ち、開発者パネルの「MCP」に接続先と `claude mcp add` のコマンドが出る
  （OAuth の代わりに、選んだ主体の Project トークンを `--header` に渡す。10 分で切れる）。
- `kit build` が目録（`mcp-tools.json`）を書き、`kit check` が名前・annotations と scope の整合・description・
  ツールが触るモデル / バケット / AI / python が `capabilities` にあることを検査する（check は目録が無い・古いときは
  自分で bundle して評価し直すので、build より先に回してよい）。

### 3.12 `client.agent` — エージェント（`Agent`）

`infra/project.yaml` の `agents` に宣言したエージェント（指示文・道具・上限）を Platform で動かす。道具は同じ Project の
`kind: mcp` の App のツール（§3.11）で、エージェントは**始めた本人の権限**でツールを呼ぶ。**費用は始めた本人のクレジット**
（モデル呼び出しごとに引く。匿名の利用者は使えない）。1 回の実行（run）は `runId` を持ち、画面を閉じても最後まで続く。

| API | 書き方 |
|---|---|
| `client.agent.run({ agent, input, session?, idempotencyKey?, wait?, onEvent?, signal?, keepFinishedMs? })` | 同期（引数は `AgentRunInput`）。待ちながら受け取る（`AgentRunPromise`）。`await` すると `AgentRunResult`: `completed` なら `output`・`json`・`credits`・`model`、`failed` / `cancelled` / `expired` なら `error`、**`wait`（既定 120 秒・最大 15 分）を過ぎたら `{ status: 'running', runId }`**（例外ではない。必ず扱い、`watch` に切り替える）。`signal` は待つのをやめるだけで run は止めない。待っている間の様子は返り値の `view`（`AgentRunView`） |
| `client.agent.start({ agent, input, session?, idempotencyKey?, onFinish? })` | 非同期。受付だけを受け取る（`{ runId, session, status }`。`AgentStartInput`）。`onFinish: { app, handler }` で終わったら jobs の App に `{ runId, status }` が届く |
| `client.agent.watch(runId, { onEvent?, onError?, keepFinishedMs? })` | 進み具合と終わりを受ける（`AgentWatchOptions`。戻り値は `AgentRunView`）。Realtime の上に作られ、**`realtime` に何も宣言しなくてよい**（`agent` の channel は Platform が足す。自分で宣言しない）。購読を始めたとき・つなぎ直したときに今の状態を 1 回読み、後は届いた分を重ねる。終わったら自動で閉じる。画面だけ |
| `client.agent.get(runId)` | 今の状態（`AgentRun`: `status`・`output`・`credits`・`error`・確定した `messages`・生成途中の `draft`・動いている `activities`・`seq`） |
| `client.agent.cancel(runId)` | 止める（それまでの費用は戻らない） |
| `client.agent.deleteSession(session)` | 会話（`session`）を消す。**会話を保存しているアプリは、自分のデータを消すときに合わせて呼ぶ**。消した会話の run は `get` で状態・`credits` だけ読め、`output`・`messages` は空 |

- **画面の状態は `AgentRunView`**: `getState()` と `subscribe(listener)`（戻り値で購読をやめる）・`close()`。状態（`AgentRunState`）は
  `status`・`messages`（`AgentMessage`: `id`・`role`・`text`）・`draft`（`messageId`・`text`。生成途中の文字）・`activities`・`credits`・
  `error`・`runId`・`seq`。React は `@workspace/miniapp-sdk/react` の `useAgentRun(runId, { keepFinishedMs? })` が同じ状態を返す。
- **作業の表示（`AgentActivity`）**: ツール実行・Web 検索・考え中などの、メッセージではない作業。`kind`（`tool` / `web_search` /
  `thinking` / `model`）・`title`（人が読む名前）・`state`（`running` / `succeeded` / `failed` / `cancelled`）・`detail`（入力の要約）・
  `result`（結果の要約）・`startedAt`・`endedAt`。吹き出しではなく、動いている間だけ見える行として出し、終わった作業は
  `keepFinishedMs`（既定 4 秒）で `activities` から消える。表示の部品は SDK に無い（アプリが作る）。
- 生のイベント（`AgentEvent`: `status` / `text.delta` / `message` / `activity` / `credits`）が要る表示は `onEvent` で受ける。
  `watch` の `onError` は今の状態を読めなかったとき（権限が無い・見つからないなら購読も閉じる）。
- **結果の保存はアプリが決める**: Platform はアプリの DB に会話も結果も書かない。同期なら `run` の結果を、非同期なら onFinish の
  jobs で `forJob(event).agent.get(payload.runId)` の結果を、自分のモデルに保存する（その jobs の App には `jobs.consume` と
  `agent.run` の両方が要る。`agent.run` が無いと `get` が FORBIDDEN。`forJob(event).db` で保存するなら `jobs.data` も要り、
  依頼者と run を始めた App の権限で読み書きする。cron から始めた run は依頼者が居ないので DB・Storage は使えない）。onFinish の `payload` は
  `agentRunFinished`（`@workspace/miniapp-sdk/server`。型は `AgentRunFinished`）で確かめる。
- api からは `asUser(request)` の戻り値の `agent`（`servicePermissions: [agent.run]`。その利用者が払う。api の応答時間に収まるよう
  `wait` を短くするか `start`）、jobs からは `forJob(event)` の戻り値の `agent`（そのジョブの払う人。cron は Project の持ち主）。
  サーバーの `agent` は `ServerAgent`（`run`・`start`・`get`・`cancel`・`deleteSession`。`watch` は無い）。
- 失敗を画面に出す: 残高不足は `QUOTA_EXCEEDED`（`client.ui.openCredits()`）、宣言に無いエージェント・匿名・同意前は `FORBIDDEN`。
- 宣言・道具の選び方・同期と非同期・保存の例・`kit dev` での試し方は `$fdpocket-app-agent`。

## 4. エラー（`SdkError`）

SDK は失敗を `null` / `[]` で隠さず `SdkError` を投げる。メンバーは `code`（`SdkErrorCode`）/ `retryable` / `requestId` /
`status` / `details`（`VALIDATION_FAILED` のフィールド）/ `committed`（`POST_WRITE_READ_DENIED` のとき true）。
ユーザー向けの文言は持たない（`code` を見て App が利用者の言語で出す）。

| code | 意味 | App がすること |
|---|---|---|
| `UNAUTHENTICATED` / `SESSION_EXPIRED` | トークンが無い / 切れた | 埋め込みなら Host に任せる。直接なら案内を出す |
| `TOKEN_SCOPE_MISMATCH` | トークンが別の Project・App のもの | 作りの誤り。直す |
| `FORBIDDEN` | capability かポリシーで拒否（どちらかは返さない） | 権限が無い表示。admin を member で開くと正しくこれになる |
| `NOT_FOUND` | 無い、またはポリシー上見えない | 「見つからない」表示 |
| `VALIDATION_FAILED` | 入力が ZModel の制約に合わない | `details` で欄ごとに出す |
| `POST_WRITE_READ_DENIED` | 保存はできたが読み返せない | 失敗にしない |
| `CONFLICT` | 一意制約・競合 | 入力を直させる / 再試行（retryable） |
| `RATE_LIMITED` / `QUOTA_EXCEEDED` | 回数・容量の上限 | 待つよう伝える |
| `PAYLOAD_TOO_LARGE` | 上限超え | 小さくさせる |
| `CONSENT_REQUIRED` | 利用者がこのミニアプリにまだ同意していない | Host が同意画面を出す。App は待つ |
| `GATEWAY_UNAVAILABLE` | Gateway に届かない（フェイルクローズ） | 再試行の導線。読めたふりをしない |
| `HOST_UNAVAILABLE` | 埋め込まれていない | 直接アクセスの表示に切り替える |
| `CONTRACT_UNSUPPORTED` | この成果物の契約番号を Platform がもう受け付けない | 作者に再ビルドを案内する。再試行しない |

## 5. データモデル（ZModel）

- 業務モデルは `packages/db-schema/schema.zmodel` に書く。入口はこのファイルで、`import "platform"` を消さない。
- **`platform.zmodel` は編集しない**（User・Workspace の基底・Membership・ProjectRole・RolePermission・UserProjectRole・
  AppUserState・StorageFile・StorageGrant・AuditEvent。`kit generate` が Kit の版に戻し、検証が差分を拒否する）。
- `model User with PlatformUser { … }` と `model Workspace with PlatformWorkspace { … }` に足せるのは**逆向きの relation だけ**
  （`tasks Task[]`）。`@@allow` / `@@deny` やほかのフィールドを足さない。
- **既定は拒否**。`@@allow` の無い操作は誰にもできない。ポリシーは次の 3 つの形だけで書く:
  `auth().id == ownerId`（本人）/ `workspace.members?[userId == auth().id]`（Workspace のメンバー）/
  `auth().permissions?[name == 'tasks.manage']`（Permission）。`has(auth().permissions, …)` は使えない。`auth().appSlug` を条件にしない。
- 所有者は `User` への relation、テナントは `Workspace` への relation で表す。
- **保護する列**（`ownerId` / `workspaceId` など、作った後に変えさせない列）は
  `@@allow('post-update', true)` と `@@deny('post-update', before().ownerId != ownerId)` を**対で**書く（deny だけでは拒否されない）。
- `User` への relation には `onDelete` を必ず書き、利用者を消したときに行をどうするかをモデルごとに決める: 本人だけのものは `Cascade`、共有されていて残すものは列を任意にして `SetNull`、法令・会計で残すものは `SetNull` に `@@platform.retain(reason: '…', days: N)` を付ける。`Restrict` / `NoAction` / `SetDefault` と書かないことは検証が拒否する（`USER_RELATION_ON_DELETE_*`）。
- 保持期間は本人のデータ消去時（複数User参照なら最後の参照を外す時）から数える。作成日時からは数えない。Platformが期限を管理し、他の利用者や子行から参照される行は削除を保留する。業務列の追加は期限を引き継ぎ、主キー・User参照が非互換になる変更は定期処理のエラーになる。期限が不明な行をAgentが推測で一括削除しない。
- 一覧になるモデルには並び順の列（`createdAt` と `id`）と、絞り込みの列 + 並び順の `@@index` を置く。
- 日時は `DateTime`（UTC で保存される）。

## 6. migration（`packages/db-schema/`）

| ファイル | 書く人 | 内容 |
|---|---|---|
| `schema.zmodel` | Agent | 正本 |
| `migrations/{UTC時刻}_{slug}/` | `kit db migrate`（Agent が回す） | `migration.sql` + `meta.json`。commit する。**commit 済みのものは書き換えない・消さない**（変えると `kit check` が落ちる）。次の変更は新しい migration |
| `pending/intent.yaml` | Agent（破壊的な変更のときだけ。`migrate` の前に） | 意図: `rename`（列の名前の変更）/ `drop`（消す）/ `retype`（型・NOT NULL・一意制約を変える）/ `contract`（公開の後に消す予約）。`migrate` が使って消す（commit しない） |
| `pending/data.sql` | Agent（任意。`migrate` の前に） | データの移し替え（埋め戻し・名前変更のコピー）。`migrate` が migration.sql に取り込んで消す |
| `pending/migration-policy.json` | Agent（任意） | 本番の値の変更の宣言。`migrate` が取り込んで消す |
| `masters.ts` | Agent（任意） | **マスタデータ**（カテゴリ・プラン・都道府県など、アプリが前提にする固定の行）。`kit db migrate` が migration の SQL にするので、セッション・main・本番のすべてに届く |
| `seed.ts` | Agent | `kit dev` などの試用データ（本番では流れない） |

ZModel を変えたら `kit generate` → `kit db migrate --slug <slug>` → `migrations/` と `packages/sdk/src/zenstack/` を commit
（普通の開発の `prisma migrate dev` と同じ。`kit db diff` は差分を見るだけで何も書かない）。
`kit db diff` の `destructive: true`（列・表の削除、型の変更、NOT NULL 化、一意制約の追加、既定値の無い必須列の追加）なら
`migrate` の**前に** `pending/intent.yaml` を書き、データを移すなら `pending/data.sql` も書く。

```yaml
# pending/intent.yaml
- rename: { table: Task, from: title, to: name }
- drop: { table: Task, column: legacy }
- retype: { table: Task, column: priority, to: Int }
- contract: { table: Task, column: title }   # 公開中の版が使う列は今は残し、次の公開の後に消す
```

`kit db migrate` が、意図の無い破壊的な変更・どの変更にも当たらない意図を止め、影の DB（試用の行）で
行数と `rename` / `retype` の値が保たれるかを確かめる。**公開中の版がまだ読めるか**は、main の配備で Platform が確かめる。
公開中の版が読む列を消す・名前を変える変更は 2 段に分ける: 今回は新しい列を足して両方に書く（expand。`data.sql` で埋める）、古い列は `contract` で予約する。

```ts
// packages/db-schema/seed.ts（DB client を受け取らず、初期化計画を返す）
import type { SamplePlan, SchemaType, SeedContext, SeedPlan, TestIdentity } from '@workspace/sdk'

export const testIdentities = [{ slot: 'alice', roles: [], displayName: 'Alice' }] satisfies TestIdentity[]
export default async function seed(context: SeedContext): Promise<SeedPlan<SchemaType>> {
  return { version: 1, operations: [
    { model: 'workspace', operation: 'create', args: { data: { id: await context.id('sample-team'), name: 'Sample' } } },
  ] }
}

// 画面で見るための行は samples に書く（主な一覧は 20〜40 行。状態は全種類、日付は今日の前後に散らす）
export async function samples(context: SeedContext): Promise<SamplePlan<SchemaType>> {
  const workspaceId = await context.id('sample-team')
  const now = new Date(context.initializedAt).getTime()
  return { version: 2, rows: [
    { model: 'task', key: 't01', data: { title: '見積書を A 社へ送る', status: 'todo',
      dueAt: new Date(now + 86_400_000).toISOString(), ownerId: context.users.alice!.id, workspaceId } },
  ] }
}

```


**マスタデータ**（`masters.ts`）は本番にも要る固定の行。試用データ（`seed.ts`）とは別に書く。

```ts
// packages/db-schema/masters.ts
import type { MasterData, SchemaType } from '@workspace/sdk'

export default {
  category: [
    { id: 'food', name: '食品', sortOrder: 1 },
    { id: 'drink', name: '飲み物', sortOrder: 2 },
  ],
} satisfies MasterData<SchemaType>
```

- 行は**文字列の `id` を必ず書く**（環境が違っても同じ行を指すため。業務データはこの id を参照する）。値はスカラー（String・Int・Float・Boolean・DateTime・enum・Json）だけ。並びは参照される側を先に。
- マスタのモデルは**アプリから書けない**ようにする（`@@allow('read', …)` だけ。create / update / delete / all を許すと `MASTER_MODEL_WRITABLE`）。管理画面から編集したいデータはマスタではなく普通のモデルにする。
- 足す・直したら `kit db migrate --slug <slug>`。前の migration との差分が INSERT / UPDATE になり、同じ migration に入る（マスタだけの変更も migration になる）。`@updatedAt`・`@default(now())` の列は migration の時刻で埋まる。
- **値の直しは `masters.ts` を直すだけ**。`pending/migration-policy.json` に `transforms`（`map` など）を書かない（マスタの表は本番の値の保全の対象外で、不要）。
- **行は消せない**（`MASTER_ROW_REMOVED`。業務データが参照しているかもしれない）。使わなくなった行は `active` などの列で無効にする。
- 直し忘れは `kit check` の `MASTERS_NOT_MIGRATED` が止める。

`SeedOperation<SchemaType>` は一つの型付きモデル操作、`SeedPlan<SchemaType>` はその一覧。
`SeedContext.environmentId` と `SeedContext.resourceGeneration` は対象セッションの固定世代、
`SeedContext.initializationId` は再試行で変わらない初期化 ID、`SeedContext.source` は実在する Git commit または内容で固定した作業ツリー、
`SeedContext.initializedAt` は固定時刻の ISO 文字列。`DateTime` 列へ渡すときは `new Date(context.initializedAt)` に変換し、文字列を直接代入しない。`SeedContext.id` は初期化 ID を使う安定 ID 生成、
`SeedContext.users` は `admin`・`member`・`anonymous` と追加 slot の正規試用 User。
`TestIdentity.roles` は project.yaml に宣言された Role の名前だけ。

`SamplePlan<SchemaType>` はプレビュー用サンプルの宣言的な更新計画。`seed.ts` の名前付き
`samples(context): Promise<SamplePlan<SchemaType>>` が `{ version: 2, rows: [{ model, key, data }] }` を返す。
key はモデル内で安定した名前で、data には ID を書かない。別のサンプルへの参照には `await context.id(key)`、
主体への参照には `context.users` を使う。scalar のみ、単一文字列 ID のモデルに限る。同じ key の行は
最新版のサンプルで更新される。`@updatedAt` の列は書かなくてよい（Platform が書く。`@default(now())` は DB の既定値）。投入に失敗したら seed やスキーマを修正する。v1 の `SeedPlan` は初期化専用。

## 7. 上限

| 項目 | 値 |
|---|---|
| `take` | 既定 50・最大 200 |
| リクエストの本体 | 1 MiB |
| `createMany` | 500 行 |
| `include` の入れ子 | 深さ 3 |
| ファイル | 1 つ 5 GiB（100 MiB 超は Multipart） |
| バケット | 10 個 |
| 冪等キー | 10 分 |
| 署名 URL（ダウンロード） | 60〜300 秒 |
| エージェント（`agents`） | 8 個まで |
| エージェントの `maxTurns` / `maxDuration` | `maxTurns` は任意で 1〜100、未指定ならモデル呼び出し回数の上限なし。 `maxDuration` は 1m〜24h（実行開始から。同じ会話で前の run を待つ時間の上限も同じ長さで、超えたら `queue_timeout`） |
| `client.agent.run` の `wait` | 既定 120 秒・最大 15 分（過ぎたら `running` を返す） |
| エージェントの実行・`watch` | 回数・同時数の制限は無い（上限はクレジットと上の 2 つ。`watch` は Realtime の接続を 1 本使う） |

## 8. 依存とビルド

- npm の公開パッケージは足してよい（足す前に `$fdpocket-app-dependencies` の基準で調べる）。`package.json` に書いて `bun install` し、
  **`bun.lock` を commit する**。
- **git・URL・`file:` の依存は不可**（`kit build` が install の前に落とす）。`bun.lock` は npm レジストリの版 + integrity と `workspace:` だけ。
- **`bunfig.toml` を変えない**（`ignoreScripts`: 依存の install スクリプトを動かさない / `linker = "isolated"`: 各 package は自分の `package.json` に宣言した依存だけを解決する）。
  `kit build` は `--frozen-lockfile --ignore-scripts` で入れるので、書き換えても効かない。
- SDKの依存宣言が変わる更新時は、元のアプリ依存とlockの整合を確認してからSDK差分をlockへ反映し、
  その後に固定インストールする。ローカルで更新されたSDK宣言と`bun.lock`は通常の編集と一緒にcommitする。
- `packages/miniapp-sdk/` と `packages/project-protocol/` は Kit が置く。編集しても Kit の版に戻る。
- ビルドは必ず `kit build`（`dist/<slug>/` と `dist/.artifact-index.json`）。Vite を直接動かした `dist/` は送れない。

## 9. 禁止事項

| 禁止 | 代わりに |
|---|---|
| ブラウザ（web App）から Gateway と `network.browser` 以外への `fetch` / `XMLHttpRequest` / `WebSocket` / `EventSource` | データは `client.db`、ファイルは `client.storage`。秘密が要る外部サービスは api / jobs から `network.egress` と `secrets` を宣言して呼ぶ（§2・`$fdpocket-app-integrations`） |
| 秘密の値をコード・manifest・`.kit/dev.vars` 以外のファイルに書く・web に渡す（`variables` に入れるのも同じ） | 名前を `secrets` に宣言し、api / jobs の `env.<名前>` で読む。値は作者がアプリ管理画面で入れる。ブラウザに出してよい設定値（公開キー・埋め込み URL など）だけを `variables` にする |
| サーバーの資格情報（`env.PLATFORM_SERVICE_CREDENTIAL`）をブラウザへ返す・利用者の認可を迂回して DB・Storage を使う | API リクエスト中は `asUser(request)`、利用者のジョブ中は届けられたイベントを `forJob` に渡す（§3.2a） |
| `localStorage` / `sessionStorage` / `indexedDB` / Cookie にトークン・個人情報を置く | トークンは SDK がメモリに持つ。画面の好み（並び順など）だけは置いてよい |
| 外部 CDN の `<script>` / フォント / 画像の URL | npm の依存か、`apps/<slug>/public/` に同梱する |
| `eval` / `new Function` | 素直に書く |
| 生の SQL（`$queryRaw` / `$executeRaw`）・`$transaction` | `client.db` の操作 |
| `platform.zmodel` / `packages/sdk/` / `packages/miniapp-sdk/` / `packages/project-protocol/` / `migrations/` の手での編集 | 正しい手順（§5・§6） |
| App が別の App を import する・package が App を import する・`../` で他の package のファイルを触る・`package.json` に宣言していない package を import する | 共有するコードを `packages/<name>` に出し、`@workspace/<name>` で import して使う側の `package.json` に宣言する（`$fdpocket-app-structure`） |
| **admin の権限を画面の条件分岐で代用する** | `requiredPermission` と ZModel のポリシーで守り、`client.auth.can` は表示だけ |
| 利用者が互いに送る自由入力を、通報・ブロックの手段なしに公開する | §3.5 の 3 つを入れる。入れられないなら公開範囲を Workspace に閉じる |

## 10. 掲載情報（`listing/`）

`listing/listing.json` の `title` / `tagline` / `description` / `category` / `tags` と、`listing/icon.png` / `listing/cover.png`。
初回は用途・表示名に対応する短い英語のURL名 `repositoryName` も付ける（`team-taskboard` など）。所有者内の重複だけPlatformが `-2`、`-3` と調整する。確定済み・手動変更済みのURL名は上書きしない。ランダム文字列・UUID・依頼文の切り出しを名前にしない。
`category` は次から 1 つ: `business` / `productivity` / `education` / `kids` / `community` / `tools` / `lifestyle` / `finance` /
`health` / `medical` / `entertainment` / `games` / `news` / `books` / `reference` / `music` / `photo_video` / `graphics_design` /
`food_drink` / `shopping` / `travel` / `navigation` / `sports` / `weather` / `developer_tools` / `other`。書き方は `$fdpocket-app-listing`。

`screenshots` はアプリ詳細のギャラリーに撮るページの宣言（`mobile` / `desktop` 各 5 枚まで。`{ app, path, as, caption, requested }`）。
画像は Platform が検証で公開物から撮る。利用者が指定したページ（`requested: true`）と作者のアップロードは Platform が残す。

`releaseNotes`（`outputs/build-report.json` に書く。`listing/listing.json` には書かない）は版の差分・実施した検証とその結果を記録する。未実施のテストや推測を確認済みと記載しない。作者メッセージはPlatformの別欄で扱う。

## 11. `build-report.json`

着地のターンに `./outputs/build-report.json` を書く。Platform は**申告**として扱い、中身は検証で確かめる。

```json
{
  "project": { "…": "infra/project.yaml をそのまま JSON にしたもの" },
  "apps": { "web": { "entry": "dist/web/index.html" }, "admin": { "entry": "dist/admin/index.html" } },
  "schemaVersion": "kit build の schema_version",
  "notes": ["実装できなかった要求・Skill と食い違った点・掲載情報を直した理由など（無ければ省く）"],
  "listingRequested": ["title"],
  "releaseNotes": "## 変更内容の短い見出し\n\nこの版で変わったこと",
  "assumptions": [
    { "id": "tenancy", "text": "店舗ごとにデータを分ける前提で作りました",
      "alternatives": [{ "id": "single", "label": "1 店舗だけで使う" }] }
  ],
  "acceptance": [
    { "test": "店舗スタッフが空き枠に予約を入れると一覧に出る", "result": "verified" },
    { "test": "別の店舗のスタッフには他店舗の予約が見えない", "result": "not_verified", "reason": "live の E2E に届かない" }
  ],
  "setup": [
    { "service": "Google カレンダー", "why": "予約をカレンダーに写すため", "what": "予定の読み取り", "mocked": true }
  ],
  "next_step": { "kind": "adopt", "reason": "完成の基準がすべて確認できたため、変更を取り込めます" },
  "stage": "build",
  "policy_revision": 0
}
```

| 項目 | 内容 |
|---|---|
| `stage` | `"build"`（作った）/ `"questions"`（質問だけ。コード・dist なし）/ `"concept"`（企画だけ。dist なし）/ `"reply"`（答えただけ）/ `"refused"`（規約で断った）/ `"settings"`（規約の設定だけ） |
| `assumptions` | 推奨で決めた前提のうち、外れると作りが大きく変わるもの。**最大 3 つ**。`id`・`text`・`alternatives`（`id`・`label` を 1〜3 個）。画面は「この前提で作りました」と示し、各前提に「違う」を出す |
| `acceptance` | 完成の基準（業務の言葉のテスト名）ごとの結果。`result` は `verified`（実際に実行して通った）/ `not_verified`（`reason` 必須）/ `failed`。最大 12 件 |
| `setup` | 利用者に設定してもらうこと。`service`・`why`・`what`・`mocked`（資格情報が無い間はモックで動いているか）。最大 5 件 |
| `next_step` | 次の一歩を **1 つだけ**。`kind` は `adopt`（変更を取り込む）/ `review_main`（main で確認）/ `prepare_publish`（公開の準備）/ `invite_users`（利用者を招待）/ `setup_connection`（接続の設定）/ `none`。`reason` は 1 文。実行するのは本人 |
| `summary`・`questions` | `stage` が `"questions"` のときだけ。`summary` は 1 文、`questions` は最大 3 問（`id`・`kind`＝`single` / `multi` / `text`・`prompt`・`why`・`options`（2〜4 個。`id`・`label`・`recommended`）・`default`）。形は `$fdpocket-app-design` §4 |
| `listingRequested` | 利用者が手で直した掲載項目を、依頼どおりに変えたときだけ |
| `policy_revision` | 貢献ブランチで読んだ規約の revision、または設定ツールが返した revision |

## Realtime（DB変更・Broadcast・Presence）

`client.realtime` はPlatform管理のCloudflare Durable Objectsへ接続する。Supabase Realtimeへ直接接続しない。保存には従来の`client.db`を使う。Broadcastは一時メッセージ、Presenceは接続中の状態で、保存や切断中の再配信はしない。

```ts
const room = client.realtime.channel('document', { key: documentId })
  .on('db_changes', { model: 'message', event: '*' }, change => reloadMessages(change))
  .on('broadcast', { event: 'typing' }, ({ payload }) => showTyping(payload))
  .on('presence', { event: 'sync' }, () => showOnline(room.presenceState()))
  .subscribe((status, error) => {
    if (status === 'SUBSCRIBED') renderInitialRows(room.snapshot())
    else showConnectionStatus(status, error)
  })
await room.send({ type: 'broadcast', event: 'typing', payload: { active: true } })
await room.track({ editing: true })
// 画面から離れたら必ず解放する。
await room.unsubscribe()
```

DBのみの購読には`channel('changes')`を使う。モデルはmanifestの`realtime.models`、roomは`realtime.channels`へ宣言する。roomのjoin・受信・送信・presenceには既存のモデルポリシーによる権限を宣言し、公開channelを作らない。filterは`{ field, op, value }`、opはeq/neq/lt/lte/gt/gte/in、selectは列名配列。filterは認可の代用にならない。登録はsubscribe前に行う。1channel内では同じmodelのDB購読は1つまで。異なるfilterやselectで同じmodelを購読するときは別channelを作る。

`SUBSCRIBED`時の`snapshot()`は認可済みの初期行。INSERT/UPDATEの`new`は配送時の最新の認可済み投影で、変更時点の完全な行履歴ではない。DELETEはこの接続ですでに見えた行のキーだけを返し、`old`に過去の本文を期待しない。`RESYNC_REQUIRED`ならSDKが新しいticketで再接続し、認可済みsnapshotを取り直す。200行を超える初期snapshotは購読filterで対象を絞る。切断中のsend/trackは失敗し、自動再送しない。失効・権限拒否は停止し、通常の回線切断は新しいticketで再接続する。`removeChannel`・`removeAllChannels`でも解放できる。

Realtimeの公開型は次の契約を表す。`Realtime`はclient.realtime、`RealtimeChannel`はchannelの戻り値。`RealtimeChannel.untrack()`は自分の接続のpresenceを取り下げる。

| 型 | メンバー・意味 |
|---|---|
| `ChannelOptions` | `key`は対象行のキー、`broadcast.self`は自分への配送、`broadcast.ack`は受理確認 |
| `ChangeFilter` | `model`・`event`・`filter`・`select`による購読定義 |
| `BroadcastMessage` | `event`と任意JSONの`payload` |
| `PresenceState` | server発行のUserキーからconnection metasの配列への辞書。metaの`presence_ref`はserver発行の接続識別子 |
| `RealtimeSnapshot` | `model`と`rows`（認可された初期行の配列） |
| `RealtimeChange` | `eventId`は重複排除ID、`eventType`はINSERT/UPDATE/DELETE、`model`は対象、`primaryKey`はキー、`new`は最新投影、`old`は既定空または既知キー、`capturedAt`は取得時刻、`cursor`は再開位置、`dataMode`はcurrent/key_only |
| `RealtimeStatus` | SUBSCRIBEDは初期snapshot同期済み、TIMED_OUTは接続期限超過、CLOSEDは明示解除、CHANNEL_ERRORは失効・拒否・回線障害等。再接続後は新しいsnapshotでSUBSCRIBEDになる |
| `RealtimeSocketFactory` | テスト等で使うWebSocket生成関数。`ClientOptions.webSocket`に注入できる。通常のAppでは指定しない |

`SdkErrorCode.REALTIME_DISABLED`はmanifestや実行環境にRealtimeの宣言が無い。`SdkErrorCode.REALTIME_CAPACITY`は接続上限、`SdkErrorCode.RESYNC_REQUIRED`は取得位置や認可の変更によりsnapshotの再構築が必要な状態。SDKはRESYNC_REQUIREDで新しいticketを取得して再接続し、最新snapshotに置き換える。FORBIDDENでは再接続しない。
