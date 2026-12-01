---
name: fdpocket-app-testing
description: ミニアプリが動くことを確かめる。Vitest で書くテストの対象、kit dev（開発用 Host ページ・主体の切り替え・FORBIDDEN が正しい場面・起動し直す場面）、kit check の項目、kit build の結果（artifact_hash・apps・vite_warnings）の読み方。データと画面ができたときと、着地の前に使う。
---

# 確かめる

## 1. Vitest（純ロジックだけ）

- 対象: 計算・変換・入力の検証・日付の扱い・状態の遷移など、画面と通信を持たない関数（`apps/<slug>/src/lib/*.ts` に置く）。
- 書かないもの: 部品の描画のテスト、SDK を丸ごと置き換えたテスト、実装をなぞるだけのテスト。
- `apps/<slug>` で `bunx vitest run`（Vitest はテンプレートの依存にある）。

## 2. ローカルの smoke（`kit dev`）

`node <kit>/scripts/kit.mjs dev [--as member|admin|anonymous]` はローカル libSQL（`.kit/dev.db`）、
ファイル置き場（`.kit/objects/`）、モックの Gateway と Worker、各 App の Vite で動く。**Node は 22.12 以上**。
本物の DB・Storage・外部 API の動作を確かめたことにはならない。

| 場所 | 中身 |
|---|---|
| `http://127.0.0.1:4320` | 通常の開発用 Host ページ。App とテスト主体を切り替える |
| 起動ログにある各 App の URL | 本番と同じ bridge で App を開くローカルの画面 |


- `member` は `defaultRoles`、`admin` は `ownerBootstrap` の Role を持つ**テスト利用者**。admin でも本人のアカウントではない。
  `anonymous` も匿名のテスト主体。追加の主体は `seed.ts` の `testIdentities` に宣言する。
- admin を member で開くと、必要な `requiredPermission` が無ければ `FORBIDDEN` が正しい。
- 起動時に commit 済みの migration を当て（ZModel だけにある変更は最後に足す）、DB を初期化したときだけ seed の計画を使う。通常のローカル dev の SQL や seed を
  変えて作り直すと、そのローカル試用データは消える。本物の session DB の通常の再開では seed を再投入しない。
- 通常のローカル確認で ZModel を変えたときは `kit generate` の後に通常 dev を起動し直す。
  利用者の live は watcher が同期するので、この理由で再起動しない。
- UI ファイルは HMR。古い画面が残るときは、まず通常 dev のログと生成されたルートを確認する。

**確かめること**（smoke）:

1. Host ページと各 App が開く（HTTP 200）。起動ログ・ブラウザのコンソールにエラーが無い。
2. web を member で開き、主な流れ（`design/context.md` と完成の基準 §6）を 1 回通す: 作る → 一覧に出る → 直す → 消す。
   ファイルのアップロード・ジョブ・AI など Platform に渡す流れは、**画面を開くだけでなく実際に操作して通す**（アップロードはテスト用の小さな画像を `setInputFiles` で渡す）。`kit dev` も本番と同じ Gateway の検査を通るので、引数の誤り（例: `visibility: 'workspace'` に `workspaceId` が無い）は手元で分かる。ただしファイルの置き場・AI・ジョブの配送は手元の代わりのものなので、**main に取り込む前に `kit e2e` で本物のセッション環境を使って 1 回通す**。失敗したら、エラーに並ぶ「Platform refused or did not receive」の行（Gateway の理由・届かなかった要求）を読んで直す。App の画面の汎用の文言（「入力内容を確認してください」）からは原因が分からない。
3. 一覧で 21 件目以降が「もっと見る」で出る（seed で 20 件以上入れておく）。
4. admin を member で開くと `FORBIDDEN`、admin で開くと開く。
5. 匿名を許していない App を anonymous で開くと開かない。
6. スマホ・タブレット・PC の幅（390 / 768 / 1280。`kit shot` の既定）で崩れず、それぞれに合う形になっている（`$fdpocket-app-responsive` §9）。**`kit shot` で撮って見る**（`$fdpocket-app-visual` §7。クラウドでも手元でも）: `horizontalOverflow` / `smallTargets` / `smallTextCount` / `lowContrastText` / `coveredByBottomBar` / `consoleErrors` が 0 になり、画像で主役・余白・文字が整っている。
7. **押しても何も起きない物が無い**: 見えているボタン・リンク・メニュー・タブ・入力・切り替えを全部 1 回ずつ押し、保存される・開く・絞り込まれるなど本当に動くことを確かめる。空の `onClick`・`href="#"`・まだ無い画面へのリンク・作り物のデータを本物のように出す表示・「近日公開」の飾りは残さない（作らない物は画面から消す）。`grep -rnE 'onClick=\{\(\) => \{\}\}|href="#"' apps packages --include='*.tsx'` が 0 件になる。
8. 全対応言語で主要画面・入力案内・空状態・エラー・確認ダイアログ・`aria-label`が翻訳される。
   現在のKitのHost言語は`?locale=ja` / `?locale=en`で確認できる（既存クエリがあれば`&locale=`）。
   追加言語はアプリの共通ロケール解決・翻訳処理でも確認する。地域付きタグ、未対応ロケール、翻訳キー欠落時の既定言語へのフォールバックを検証する。
   日付・数値・通貨の書式、長い翻訳や文字量の違いによるスマホ幅の崩れも確認し、入力済みの利用者データを翻訳や言語切り替えで書き換えない。
   i18n実装は、辞書と対応言語設定の追加で言語を増やせるかも確認する。依頼の返信言語だけをi18n対応済みの根拠にしない。

## 3. 本物のセッション環境で確かめる

| 確認すること | 方法 |
|---|---|
| 計算・変換・入力の検証 | Vitest |
| 画面の表示・主要な操作・権限の無い主体で admin が開けないこと | 通常のローカル `kit dev` |
| 画像や行のバックグラウンド処理 | 通常のローカル `kit dev` で、許可された依頼、別の主体や Workspace のデータへの拒否、画面を開き直した後の状態表示を確かめる。実際の Gateway の認可やタスク配送はテスト主体でセッションを使う |
| Gmail など利用者本人の外部アカウント | 画面の状態はテストデータで確認する。OAuth と SDK の実読み取りは、専用の検証アカウントで FDPocket に通常ログインし、そのアカウントの外部サービスを本人の操作で接続・許可して確認する |
| 本物の Gateway のポリシー、Worker の外部 API、Realtime、Python GPU、Storage の署名 URL・R2 Multipart | 本物の live に対する E2E |

本物で実行する前に `design/test-plan.md` を書く。必要な観測、ローカルでは確かめられない理由、App・テスト主体、
期待する結果、外部への副作用と `network.mocks`、実際に呼ぶ読み取りの理由、AI・GPU の費用を記録する。
実行後には成功・失敗、実際に本物を使った範囲、モックした範囲、未確認のことを書く。ローカルだけの成功を本物の成功と書かない。

個人接続は `kit dev` や `kit e2e --as` のテスト主体では実行できない。実接続では、ミニアプリのボタンから許可し、元の画面に戻って読み取れることを確認する。取消時は読み取りを開始せず、許可取消後は古い許可での読み取りが拒否されることを確認する。Gmail は手動再接続の成功後に古い許可が拒否され、ミニアプリからの再許可で読み取れるところまで確認する。同意が得られない場合は、実接続を未確認として記録する。

```bash
node <kit>/scripts/kit.mjs e2e --as member
node <kit>/scripts/kit.mjs e2e --as admin --app admin --test design/e2e.ts
```

`--as` は必須。つなぐ先はいつもこのチャットのセッション環境（消えてよい開発用の環境。main と本番には触れない）。
手元では `kit dev --connect` と同じく、本人のログインで手元の Vite をこのチャットのセッション環境へつなぎ、
準備ができてから Playwright でテスト主体として開き、終わったら切断する。
許可証（`KIT_TEST_GRANT`）は要らない。別の `kit dev --connect` が動いているとその接続は閉じる（同じポートなら先に止める）。
初めて開く App では共有の同意が要る。先に `kit dev --connect --as <主体>` を開いて利用者に許可してもらってから実行する。
手元で初めて `kit e2e` / `kit shot` を使うときは、Kit が Playwright と Chromium（約 100 MB）を自動で入れる（1 回だけ）。
入れられなかったときはエラーに出るコマンドを実行してからやり直す。
`--app` を省くと `web`、無ければ最初の web App を使う。
### 正常系の流れ（`design/e2e/*.ts`）

画面 App がある Project では、**利用者がする流れごとに 1 ファイル**を `design/e2e/` に書き（例: `design/e2e/register-card.ts`・`design/e2e/admin-list.ts`）、
`design/test-plan.md` の「正常系」にパスで並べる（`- 名刺を撮って登録する → design/e2e/register-card.ts`）。
シナリオの先頭で `export const as = 'member'`・`export const app = 'admin'` と書けば、その流れだけテスト主体・App を変えられる（無ければ `--as` / `--app`）。

- `--test` を付けずに `kit e2e --as <主体>` を実行すると、`design/e2e/` の流れを**全部**回す。1 つ落ちても残りを回し、`flows` に流れごとの結果を出す。1 つでも落ちたら失敗で終わる。
- **commit してから回す**。commit していない変更があると結果を残さない（`recorded: false`）。残した結果はその commit の中身と一緒に覚えられる。
- `kit check` は、流れが 1 つも無い・一覧と食い違う・いまの commit で全部を回していない・落ちたままの流れがある、を警告する（`E2E_FLOWS_MISSING` / `E2E_FLOW_UNLISTED` / `E2E_FLOW_MISSING` / `E2E_NOT_RUN` / `E2E_FAILED`）。公開・配備では止めないので、**push の前に警告を消す**。直したら commit して回し直す。

`--test` は source 内の相対パスで、その 1 つだけを回す（結果は残さない。直している途中の確認に使う）。
`design/e2e/` が無く `--test` も無いときは、`design/e2e.ts` があれば実行し、シナリオが無ければ実行しない（プレビューが開くかの確認は Platform がターンの終了時にする。あなたはしない）。
シナリオは TS / JS の default export として書く。`page` は実際の Playwright Page、`frame` は接続した App の Frame。
期待と違えば例外にして失敗させる。シナリオの引数に許可証やセッショントークンは渡らない。

```ts
export default async ({ frame }) => {
  const heading = frame.getByRole('heading', { name: '一覧', exact: true })
  await heading.waitFor({ state: 'visible' })
}
```

テストのブラウザは日本語（`ja-JP`）の設定で開くので、App は日本語で表示される。英語の画面を確かめるときは、シナリオの中で `?locale=en` を付けて開き直す。
引数にはほかに `page` / `app` / `identity` / `environmentId` がある。単なる接続 smoke の成功を、業務操作や権限制御まで確認した結果としない。
HAR・storageState・trace・スクリーンショットは自動保存しない。結果は秘密を除いて計画へ追記する。

### 許可証とテスト主体

- 手元の `--connect` は本人のログインでテスト主体のトークンを交換する。セッション環境の DB・Storage・AI は本物で、費用はチャットの持ち主が払う。
- 選べるのは予約主体 `admin` / `member` / `anonymous` と `seed.ts` で宣言した slot。
  発行されるのはそのテスト利用者のトークンだけで、本人のトークンは使わない。
- 本人としてログインする、`KIT_LIVE` の値や保存済みセッションで代用する、トークンを手作りする回避はしない。
- 許可証・トークンを `.env`、`.kit/`、テスト計画、ログ、最終返答に書かない。Playwright の `storageState` をファイルへ保存しない。
  ヘッダー・認証 URL・HAR・trace に秘密を記録しない。テスト結果には必要な観測と安全なエラーだけを残す。

### 副作用と費用

- 決済・メール・Push などの副作用がある外部 API は、`network.mocks` の固定応答で代えるのが既定。
  モックの無い宛先は成功扱いにせず 501 になる。失敗を握りつぶさず、必要な応答を宣言する。
- 本物の外部サービスで確かめるのは、副作用の無い読み取りを既定とする。その必要性と宛先を計画に書く。
  外部参加者のモックの制限を、コードやヘッダーで解除しない。
- DB・Storage のテスト主体は架空でも、実際に呼ぶ AI・GPU の費用は**チャットの持ち主**が払う。
  必要な範囲と回数に絞り、課金を避けるために本人トークンへ切り替えたり別の支払い元を指定したりしない。
- 受理済みの非同期処理はテスト時のモックの区分を保つ。ターン終了や許可証の期限切れだけで、受理済みの処理まで取消済みと報告しない。

## 4. `kit check`

`node <kit>/scripts/kit.mjs check`。落ちたら終了コード 2 と理由（標準エラー）。Plugin の hook も送信の前に同じものを走らせる。

| 項目 | 落ちたら |
|---|---|
| `infra/project.yaml` の形 | 理由のパスを直す |
| `platform.zmodel` / 同梱の SDK（`packages/miniapp-sdk/`・`packages/project-protocol/`）が Kit の版か | `kit generate` で戻す |
| `bun.lock`（npm レジストリの版 + integrity と `workspace:` だけ） | git・URL・`file:` の依存を外して `bun install` |
| commit 済みの `migrations/` を書き換えていない（新しい migration を足すのは可） | 変更を戻す（`git checkout <base> -- <変えた migration>`）。変えたいなら新しい migration |
| ZModel と `migrations/` が一致（`MIGRATION_MISSING`） | `kit db migrate --slug <slug>` → commit |
| 型（`apps/<slug>/tsconfig.json` のある App を `tsc -b`。`TYPE_ERROR` に場所が付く） | 型の誤りを直す。SDK の API の使い方の誤り（例: `client.python.run()` を `await` せずに `.wait()`）もここで落ちる。`// @ts-ignore` や `any` で黙らせない |

通っても Platform 側の検証（取り込み・静的・画面を開く動的検証）は必ず走る。

## 5. `kit build`

`node <kit>/scripts/kit.mjs build` は lockfile の検査 → 同梱物を置く → `bun install --frozen-lockfile --ignore-scripts` → `kit generate` →
web の App ごとに Vite → `dist/<slug>/` と `dist/.artifact-index.json`。結果の JSON:

| 項目 | 読み方 |
|---|---|
| `artifact_hash` | 全 App の中身のハッシュ（同じソースなら同じ値） |
| `schema_version` | ZModel から作ったスキーマのハッシュ（`build-report.json` の `schemaVersion` に写す） |
| `apps` | App ごとのファイル数・大きさ・ハッシュ |
| `warnings` | project.yaml の注意（匿名の書き込みなど）。意図していなければ直す |
| `vite_warnings` | Vite の警告。500 kB を超えるチャンク・解決できない import は直す（大きな依存を足していないか見直す） |

`dist/` は `kit build` だけが作る。Vite を直接動かした・後から書き換えた `dist/` は `pack` が断る。

## 6. 完成の基準（業務の言葉のテスト）

「ビルドが通った」は完成ではない。**依頼者の業務でそのアプリが使えること**が完成で、その基準を**実行できるテスト**として持つ（要件の文書は作らない。コードと二重になる）。

- 新規・大きな変更では 3〜7 本。**テスト名を業務の言葉**にする（例: 「店舗スタッフが空き枠に予約を入れると一覧に出て、同じ枠には入らない」）。
  置き場は Vitest か `design/e2e/*.ts`（live が使えるときだけ。§3）。
- **権限のテスト（「見えない」「変えられない」）を必ず 1 本以上**入れる（別の主体で読み書きして拒否されること）。
- 小さな修正では新しいテストを書かず、既存のテストが通ることを確かめる。
- `build-report.json` の `acceptance` に、テストごとの結果を書く:

```json
"acceptance": [
  { "test": "店舗スタッフが空き枠に予約を入れると一覧に出る", "result": "verified" },
  { "test": "別の店舗のスタッフには他店舗の予約が見えない", "result": "not_verified", "reason": "live の E2E に届かない" }
]
```

  `result` は `verified`（**実際に実行して通った**）/ `not_verified`（実行していない・実行できない。理由を `reason` に）/ `failed`（通らなかった）。
  **`verified` と書けるのは実際に通したものだけ**。ビルド成功・型チェック成功は `verified` の根拠にならない。
  画面はテスト名と結果をそのまま結果カードに出す。

## 手元のセッション接続

本物のセッション DB・AI・Python が必要なら `$fdpocket-dev` に従い `kit dev --connect`。
Host で利用者が明示的に同意し、本人または宣言済みの主体だけで試す。通常の `kit dev` はローカルのモック。
`--ai` による別の AI 接続は使わない。接続中の変更は未 push の作業ツリーであり、公開版・main・built と混同しない。

## 制作ターンの確定条件

実装→ビルドと `kit check` の成功→commit→リモートの作業ブランチへの提出、の順に進む。そのチャットの本物のプレビュー起動確認は、Platform がターンの終了時に行う（Kit の起動・同期・画面の応答）。失敗したら原因があなたへ戻るので、そこから修正し、再ビルドして成功するまで繰り返す。あなたはプレビューの起動確認はしない。あなたの Sandbox は外への接続を制限していて、公開されたプレビューの URL に届かないので、試しても確認にならない。ビルドと `kit check` が通っていれば commit・提出して終える。通常devの成功を本物のプレビュー起動の代わりに報告しない。ビルド成功だけ、AIの最終回答だけでcommit・提出・完了にしない。本流への取り込みと公開は別の明示操作。
