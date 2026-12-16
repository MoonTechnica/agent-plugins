---
name: fdpocket-app-ui
description: ミニアプリの画面を作る。この基盤で画面が動くための約束（アプリ名の帯を作らない・AppShell・ナビ・明暗・セーフエリア・CDN 禁止・kit shot で撮って見る）、shadcn の部品（packages/ui）と Tailwind のトークン、TanStack Router のファイルベースのルート、SDK のフックでのデータ取得と一覧のページング、読み込み中・空・エラーの状態、SdkError の出し分け、スマホ幅とキーボード・セーフエリア・タップ標的。画面を作る・直すときに使う。
---

# 画面を作る

*この Skill は技術的な約束（ルート・データ・状態・スマホ幅）と、この基盤で画面が動くための条件（§0）。React の書き方は `$fdpocket-app-react`、データが増えたときの原則（ページング・取る列・一括処理）は `$fdpocket-app-scale`、部品設計のパターンは `$fdpocket-app-react-patterns`、安全は `$fdpocket-app-security`、業務の記録の型は `$fdpocket-app-business-patterns`。*

*見た目（方向・配色・書体・レイアウトの個性・動き）は、同梱した原本の Skill に任せる: 作る前に `$fdpocket-frontend-design` で方向を決め、業種に合う配色・書体・UX の規則は `$fdpocket-ui-ux-pro-max` の検索で引き、作ったら `$fdpocket-web-design-guidelines` で点検する。§0 はそれらと食い違ったときに優先する、プラットフォームの事実だけを書く（見た目の好みは書かない）。*

## 0. プラットフォームの画面の約束

ミニアプリは FDPocket（スーパーアプリ）の中や、ホーム画面・単独のタブで開かれる。次はそのための条件で、見た目の Skill の提案より優先する。

| 約束 | 理由 | やり方 |
|---|---|---|
| **アプリ名の帯（上に固定したヘッダー）を作らない** | FDPocket がアプリの名前・閉じる・メニューを上に出す。足すと名前が 2 回並び、本文が狭くなる（`kit shot` が `appBarAboveContent` を出す） | 各画面の先頭は `PageHeader`（その画面に何があるか・`back`・主な操作）。PC 幅で画面をまたぐ道具（検索・通知・アカウント）だけ `AppShell` の `topBar`（`md` 以上だけ。アプリ名は置かない）。ロゴとアプリ名は、単独で開く管理画面の `AppNavHeader` だけ |
| **外枠は `__root.tsx` の `AppShell` で 1 回だけ** | セーフエリア・明暗・ナビ・本文の幅を 1 か所で持つ | 本文の幅は主な画面の中身で選ぶ: 読み物・1 画面の道具・フォーム中心は `width="narrow"`、一覧・表・ボード・ダッシュボードが主の画面（業務の利用者画面も管理画面も）は `width="wide"`、カンバン・カレンダーは `width="full"`。1280px でスマホの 1 列を真ん中に置いただけにしない（表は列に、ボードは段階ごとの列に、詳細は 2 カラムに）。`safeArea={useSafeArea()}`・`colorScheme={useColorScheme()}` を渡す。フッターは `footer`（本文の最後。画面の下に固定しない） |
| **ナビは行き先が 2 つ以上なら必ず** | 画面へ行く道が無いと、作った画面に誰も来られない | `NAV_ITEMS`（web）/ `NAV_GROUPS`（admin）に書く。**主な行き先を足したら、同じ変更でここに 1 行足す**。詳細・編集・確認は元のセクションから開けるようにし、独立した枠は増やさない。`AppNav` は幅で下のタブ → レール → サイドバーに変わる。見た目（色・形・アイコン）は `app-nav.tsx` ごと変えてよい。`AppNavigation` が 6 個以上を自動で振り分ける（よく使う 4 つと「その他」が下に残る）。shadcn の `Sidebar` は足さない（`AppNav` と二重になる） |
| **明暗の両方を作る。切り替えは自作しない** | Host の設定に従う（アプリが勝手に変えると Host とずれる） | 色は `globals.css` の `:root` と `.dark` の両方のトークンに書き、画面は `bg-background` などトークンだけで塗る（`bg-zinc-900` や `#fff` を書かない）。明暗のスイッチ・`prefers-color-scheme` での判定・`.dark` の付け外しを書かない（`AppShell` がやる） |
| **端に接する要素はセーフエリアの分を空ける** | 開き方（FDPocket の中・ホーム画面・ブラウザ）で取り方が違う | `--safe-top` などの `--safe-*` を使う（`env()` を直接書かない。`$fdpocket-app-pwa` §2） |
| **外部 CDN を読まない** | CSP で止まる。オフラインで壊れる | 書体は npm の `@fontsource-variable/<name>`（無ければ `@fontsource/<name>`）を `packages/ui` に足し、`packages/ui/src/styles/globals.css` の先頭の `@import` を差し替えて `--font-sans` などのトークンに書く。Google Fonts の `<link>`・`@import url(...)` は使わない。画像は `apps/<slug>/public/` か `client.storage` |
| **入力欄の文字は 16px 以上・押せる所は 44px 以上** | iOS は 16px 未満の入力欄で画面を拡大する。指で押せる大きさ | `Input` / `Textarea` は `text-base`（`text-sm` で上書きしない）。ボタンの既定は 44px 高（`--control-h`）。小さいアイコンも padding で広げる |
| **`$fdpocket-ui-ux-pro-max` の答えは素材で、そのまま貼らない** | 原本はこの基盤を知らない | 返る書体の `Google Fonts` の URL・`@import` は使わず、同じ書体の `@fontsource` を探す（無ければ近い書体）。業種で返る配色（例: 業務・CRM の汎用の青）やランディングページ向けのレイアウト（hero・大きな CTA）は採らず、`$fdpocket-frontend-design` で決めた方向と、毎日使う画面の密度に合わせて選び直す |
| **文言は辞書から**（§1） | 対応言語が増える | 見た目の Skill の例文（英語の見出し・ボタン）をそのまま書かない |

**作ったら撮って見る**（クラウドでも手元でも同じ。見ずに「できた」と言わない）:

```bash
node <kit>/scripts/kit.mjs dev            # 別のプロセスで起動しておく（既に動いていれば不要）
node <kit>/scripts/kit.mjs shot --out /tmp/fdpocket/shots --path /                          # 主な画面ごとに（--path /tasks など）
node <kit>/scripts/kit.mjs shot --out /tmp/fdpocket/shots --path / --theme dark             # 暗い画面も 1 回は
node <kit>/scripts/kit.mjs shot --out /tmp/fdpocket/shots --as admin --app admin --path /    # 管理画面
```

- 既定は 390px（スマホ）・768px（タブレット）・1280px（PC）の 3 枚。画像（`/tmp/fdpocket/shots/<app>-<幅>.png`）を**開いて見る**。画面の端に固定したバー・シートがあれば `--safe-area iphone` でも撮る。
- JSON の `checks` が 0 / false / 空になるまで直す: `horizontalOverflow`・`smallTargets`・`smallTextCount`・`lowContrastText`・`coveredByBottomBar`・`consoleErrors`。`appBarAboveContent` はアプリ名の帯なら消す（その画面の道具なら残してよい）。`bottomNavMissing`・`mainNavAbsent` は知らせるだけ（直すか、意図した配置なら理由を結果に書く）。
- 320px と、狭いタブレットの分割表示・横向きも確認する。日英の長いラベル、現在地、詳細に入った状態、ブラウザの戻る、最後の項目までのスクロールを実際に操作する。6 項目以上なら「その他」を開き、リンク選択・Esc での終了・閉じた後のフォーカスを試す。
- 空・読み込み中・エラーの状態も撮る。押しても何も起きないボタン・リンクを残さない。初回利用者として一番よく使う操作を開始から結果まで通し、操作名・現在地・次にすることが見えるか確認する。
- 撮った画像は `$fdpocket-web-design-guidelines` の規則と、作る前に `$fdpocket-frontend-design` で決めた方向に照らして直す。手元の Claude Code では、作った本人ではない審査役（`design-critic` エージェント）に画像を見せ、design-critic が「直してから出す」と返したら、指摘を直して撮り直し、もう一度見せてから「できた」と言う（指摘を結果に書き写して終えない）。
- 画像を見られない環境では、`checks` の数値とトークンの使い方を根拠にし、**見られていないことを結果に書く**。

## 1. 構成

既存アプリの UI を直す場合は、そのアプリの行き先・権限・テーマを起点にする。古い雛形で `AppNavigation` や基本部品が無ければ、同梱の `templates/project` から必要な部品とスタイルだけを取り込み、同じ行き先で確認する。辞書・ルート・テーマを見本に戻さない。

- ルートは `apps/<slug>/src/routes/` のファイルベース（TanStack Router）。`routeTree.gen.ts` はプラグインが作る（手で書かない）。
  `/tasks` は `routes/tasks/index.tsx`、`/tasks/$taskId` は `routes/tasks/$taskId.tsx`。リンクは `<Link to="/tasks/$taskId" params={{ taskId: task.id }}>`。
- `main.tsx` と `ProjectProvider`・`client.auth.signInWithSuperApp()` はテンプレートのまま使う。
- 部品は `@workspace/ui/components/*` から選ぶ。既存アプリを編集するときは、まず `components.json` の style と手元の部品を確認する。部品が無ければ、同じスタイル・primitive の shadcn レジストリから `packages/ui/src/components/` に追加し、web と admin で共有する。Radix の `asChild` には単一の Link や Button を渡す。
- **基本部品の選び方**（[shadcn/ui Components](https://ui.shadcn.com/docs/components)）

  | 操作・情報 | 部品と組み合わせ |
  |---|---|
  | 主操作、補助操作、移動 | `Button` の variant を使い分ける。移動は Link、必要なら `Button asChild`。アイコンだけなら読み上げ名を付ける |
  | 入力と検証 | `FieldGroup` → `Field` → `FieldLabel htmlFor` と入力。補足・エラーは `FieldDescription` / `FieldError` を `aria-describedby` で結び、`data-invalid` と `aria-invalid` を使う |
  | 選択・切替 | 多数から選ぶ `Select` / `Combobox`、少数の単一選択は `RadioGroup`、複数選択は `Checkbox`、即時反映する設定は `Switch`。同じ画面内の表示切替は `TabsList`・`TabsTrigger`・`TabsContent` |
  | 一覧と比較 | スマホの一覧は必要な情報を絞った `ListRow`、列で比較する画面は見出し付きの `Table`。状態は `Badge` に文言を添え、行全体をリンクにするときは行内操作をリンクの外に置く |
  | 行の補助操作・モーダル | `DropdownMenuGroup` に項目を置く。短い編集は `Dialog` / `Sheet`、破壊的操作の確認は `AlertDialog`、長い編集は画面にする。モーダルにはタイトルと閉じる操作を用意する |
  | 状態と結果 | `Skeleton` で読み込み、`EmptyState` で空と次の行動、`Alert` で対処が必要な失敗。入力エラーは該当項目のそばに出す。送信中は二重実行を防ぎ、失敗時は入力を保持する |

- 色はトークン（`bg-background` / `text-foreground` / `text-muted-foreground` / `bg-primary` / `border-border` / `text-destructive`）。
  `bg-zinc-900` や `#fff` のような生の色を書かない（ダークモードが壊れる）。アイコンは `lucide-react`。
- UIのi18n対応は必須。現在の初期対応言語はja/enだが、今後の言語追加に対応できる構造にする。利用者の対応言語の指定は初期辞書へ反映し、対応言語が少なくてもi18n構造は維持する。
- `useLocale()`（`@workspace/miniapp-sdk/react`）または `client.ui.locale()` でHostの言語を取得する。ブラウザ言語だけで判定してHostの設定を無視しない。
- 文言は言語ごとの辞書にまとめる。見出し・ボタン・フォーム・プレースホルダー・空状態・送信結果・エラー・確認ダイアログ・`aria-label`を全対応言語で揃える。
  SDKエラーの生の `message` を利用者に見せず、`code` に対応する翻訳を出す。web/adminで共通の文言は共有パッケージで再利用する。
- 日時・数値・通貨は共通のロケール解決後のlocaleで `Intl.DateTimeFormat` / `Intl.NumberFormat` を使う。日時は利用者のタイムゾーンに直して表示する（DBはUTC）。
  `document.documentElement.lang` も選択したlocaleに合わせる。利用者が書いたタスク名・投稿・表示名などのデータを勝手に翻訳・上書きしない。
- 対応言語一覧・既定言語・ロケール解決は共通の一か所に置く。SDKのlocaleは文字列として扱い、`ja`かどうかだけで全言語を2択に潰さない。
  言語タグの完全一致、親タグ・基底言語、既定言語の順で対応辞書を解決する。翻訳キーの欠落は開発時に検出し、本番で生のキーや空欄を表示しない。
- ミニアプリはViteのSPAであり、Next.js用の`next-intl`をそのまま入れない。小さなアプリは型を揃えた辞書・共通の翻訳処理・SDKのlocaleで実装できる。allowlistに無い依存を追加しない。

```tsx
import { useLocale } from '@workspace/miniapp-sdk/react'

// アプリの共通i18nモジュール。対応言語・既定言語・フォールバックを一か所で管理する。
import { getMessages } from '../i18n'

function AddTaskButton() {
  const t = getMessages(useLocale())
  return <button type="submit">{t.addTask}</button>
}
```

## 2. データ

```tsx
import { useClientQueries } from '@workspace/miniapp-sdk/react'
import { schema } from '@workspace/sdk'

function TaskList({ workspaceId }: { workspaceId: string }) {
  const hooks = useClientQueries(schema)
  const args = { where: { workspaceId }, orderBy: [{ createdAt: 'desc' as const }, { id: 'desc' as const }], take: 20 }
  const pages = hooks.task.useInfiniteFindMany(args, {
    // 次のページの引数は args を丸ごと置き換える（足りない項目は引き継がれない）ので、args を広げて書く
    getNextPageParam: (last) =>
      last.length < args.take ? undefined : { ...args, skip: 1, cursor: { id: last.at(-1)!.id } },
  })
  const tasks = pages.data?.pages.flat() ?? []
  const create = hooks.task.useCreate()      // 成功すると task のクエリが読み直される
  // …
}
```

- 増えうる一覧は**必ずページング**する（原則と方式の選び方は `$fdpocket-app-scale` §2）。スマホの一覧は「もっと見る」ボタン（無限スクロールにするならボタンも DOM に残す）。
  `take` を付けずに全件を取らない（Gateway は 200 件で切る）。
- 書き込みのフック（`useCreate` / `useUpdate` / `useDelete`）は関係するクエリを自動で読み直す。手で `invalidateQueries` しない。
- 二重送信を防ぎたい作成（注文・申請）は `client.idempotent(key).db.<model>.create(...)` で送り、送信中はボタンを無効にする。

## 3. 状態（全部そろえる）

| 状態 | 表示 |
|---|---|
| 読み込み中 | 実寸に近いスケルトン（レイアウトを動かさない） |
| 空 | 何も無いことと、次の操作（「最初のタスクを作る」） |
| エラー | `SdkError` の `code` で出し分け（下）。再試行のボタン |
| 追加の読み込み中・末尾 | 一覧の末尾に表示（既存の項目を消さない） |
| 送信中 | ボタンを無効にし、結果（成功・失敗）を画面に出す |

| `code` | 表示 |
|---|---|
| `FORBIDDEN` | 「この操作の権限がありません」 |
| `NOT_FOUND` | 「見つかりません」（消された・見えない） |
| `VALIDATION_FAILED` | `details` から欄ごとのメッセージ |
| `CONFLICT` | 「すでにあります / ほかの人が変更しました」 |
| `RATE_LIMITED` / `QUOTA_EXCEEDED` | 「しばらく待ってください」 |
| `GATEWAY_UNAVAILABLE` | 「つながりません」+ 再試行 |
| `POST_WRITE_READ_DENIED` | エラーにしない（保存済み。一覧を読み直す） |
| `HOST_UNAVAILABLE` | スーパーアプリの外で開かれたときの案内 |

失敗を空の一覧として見せない（`[]` で握りつぶさない）。

## 4. スマホ幅

- 最初に 360〜430px の幅で組み、`md:`（タブレット）・`lg:`（PC）で**形を変える**（引き伸ばすだけにしない。幅の判定は CSS の `md:` / `lg:` / `desk:` で書き、`useMediaQuery` で分岐しない）。320px でも横スクロールを出さない。
- **入力欄の文字は 16px 以上**（`text-base`。shadcn の `Input` / `Textarea` はそうなっている。`text-sm` で上書きしない）。iOS で拡大されないため。
- 入力には意味に合った属性: `type="email"` `autoComplete="email"` / `inputMode="numeric"` / `enterKeyHint="send"` など。
- キーボードが画面の半分を覆う。送信ボタンを画面下に固定するなら、入力中も届くこと（フォームの直下に置くのが確実）。
- タップできる要素は 44×44px 以上（小さいアイコンも padding で広げる）。破壊的な操作（削除）を主要な操作の隣に置かず、確認を挟む。
- セーフエリアは開き方で取り方が違う。画面の端に接する要素は `globals.css` の `--safe-*` で余白を取る（`AppShell` に `safeArea={useSafeArea()}` を渡す。`env()` を直接書かない。`$fdpocket-app-pwa` §2）。
- 入力の多いモーダルは `Sheet`（スマホ幅は下から出るシート、`md` 以上は中央のダイアログに自動で変わる）。

## 5. 権限による出し分け

`client.auth.can('tasks.manage')`（または `useSession()?.permissions`）でボタンを出す / 出さないを決めてよいが、**守りではない**。
守りは ZModel のポリシーと project.yaml の capability。出していないボタンの操作も、Gateway が拒否すれば `FORBIDDEN` を出す作りにする。

## 6. 注意

- TanStack Router の `autoCodeSplitting` の `kit dev` で、ファイルを書き換えた後にページを丸ごと読み直すと、分割したルートのコンポーネントが古いまま返ることがある。
  HMR（書き換えの自動反映）では正しく更新されるので、読み直しで古く見えたら `kit dev` を起動し直す。
- 外部 CDN のフォント・画像・スクリプトを読まない（§0）。
- 配信物の画像・フォント・Worker等のURLはimport、`new URL('./asset.png', import.meta.url)`、または`import.meta.env.BASE_URL`から組み立てる。`'/image.png'`のような実行時のルート絶対パスを固定しない。検証済み・非公開アプリは認証付きの配信prefix配下で動く。Routerの`basepath`も`import.meta.env.BASE_URL`を維持する。APIにはSDKの`apiPath`を使う。
