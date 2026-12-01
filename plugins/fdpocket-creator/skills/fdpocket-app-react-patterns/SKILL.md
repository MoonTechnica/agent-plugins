---
name: fdpocket-app-react-patterns
description: React のパターン集。合成、カスタムフック、制御と非制御、状態機械、Context、URL を状態に、ダイアログ・表・Undo、フォルダー構成、アンチパターン。部品設計で迷うとき使う。
---

# React のパターンを選ぶ

*基本の書き方（分け方・状態の置き場・Effect・メモ化）は `$fdpocket-app-react`。データ量は `$fdpocket-app-scale`。ここでは**パターンの辞書**として、「どんなとき・どれを選ぶか」を決める。*
一次情報（実際に読んで確かめたもの）: react.dev（Thinking in React・Sharing State Between Components・Preserving and Resetting State・Scaling Up with Reducer and Context・useImperativeHandle・React Compiler）、Radix の Composition ガイド、TanStack Query / Router の公式、shadcn/ui の公式、Vercel `agent-skills` の `composition-patterns` と `react-best-practices`、Kent C. Dodds（State Reducer・Application State Management・Don't Sync State, Derive It・Prop Drilling）、bulletproof-react、Testing Library の指針。

**パターンは道具であって目的ではない。** 2 回目までは素直に書き、**3 回目の重複が見えてから**パターンにする（早すぎる抽象化は、重複より高くつく）。

## 1. 選び方の早見表

| 困りごと | 選ぶパターン | 節 |
|---|---|---|
| props の boolean が増えていく（`isPrimary isLarge isOutlined`） | `variant` / `size` の列挙 → それでも足りなければ別のコンポーネントに分ける | §2 |
| 複数のパーツでできた部品（タブ・メニュー・カード・表）で配置を変えたい | **compound（合成）** | §2 |
| 同じ動きを違う見た目で使い回したい | **カスタムフック**（ロジックだけ取り出す） | §3 |
| リンクをボタンの見た目にしたい | **`asChild`**（Radix の Slot） | §2 |
| 親が値を持つか、部品が持つか迷う | **制御 / 非制御**（両方受ける） | §4 |
| 状態が増えて矛盾した組み合わせが出る（読み込み中かつエラー） | **判別共用体 + `useReducer`**（状態機械） | §5 |
| 離れた部品で同じ値を使う | 持ち上げる → 合成（children）→ Context の順 | §6 |
| 絞り込み・タブ・開いている行・ダイアログを共有・戻る・再読み込みで残したい | **URL を状態にする** | §7 |
| ダイアログ・シート・確認 | **ダイアログの状態の置き場** | §8 |
| 表・一覧の操作 | **表のパターン** | §9 |
| 取り消したい | **Undo** | §10 |
| 画面・機能が増えてフォルダーが散らかる | **機能ごとのフォルダー** | §11 |

## 2. 合成（compound・slot・asChild）

- **compound（合成）**: 親が見えない Context で状態を持ち、子のパーツ（`Tabs` / `TabsList` / `TabsTrigger` / `TabsContent`）が使う。**パーツの並びや間に入れるものを呼び出し側が決められる**ので、props で何でも設定する形（`<Table columns showHeader striped …/>`）より増やしやすい。shadcn の部品（`Card`・`Dialog`・`Tabs`・`DropdownMenu`）がこの形。**自分の部品もこれに揃える**。
  ```tsx
  <OrderCard>
    <OrderCard.Header title={order.number} status={order.status} />
    <OrderCard.Body>…</OrderCard.Body>
    <OrderCard.Actions>…</OrderCard.Actions>
  </OrderCard>
  ```
  子が親の外で使われたら、Context を読むフックが**わかりやすいエラーを投げる**（`useOrderCard must be used within OrderCard`）。パーツが 1〜2 個なら compound にせず props で足りる。
- **slot（名前つき props）**: 配置が固定の部分（`header` `footer` `actions`）に要素を渡す。パーツが 3 つを超えたら compound にする。
- **children を優先**し、render props（`children={(state) => …}`）は、**親の内側の状態**を子の描き方に使うとき（仮想化した行・表のセル）だけ。
- **`asChild`（Radix の Slot）**: 見た目と動きを子の要素に渡す。`<Button asChild><Link to="/orders">一覧へ</Link></Button>` は `<a>` が 1 つだけ描かれる。**自分で `asChild` を受ける部品を作るなら、受けた props をすべて子の DOM に渡し、ref も渡す**（渡さないとフォーカスやキーボード操作が壊れる）。`as="a"` のような文字列の props は型が崩れるので作らない。
- **バリエーションは名前をつけた別のコンポーネントに**: `<Button isPrimary isDestructive isLoading>` でなく `<PrimaryButton>`・`<DestructiveButton>`。内部は同じ部品を使ってよい（Vercel の composition-patterns の最優先の規則「boolean prop の増殖を避ける」）。
- React 19: **`ref` は普通の props**で、新しく `forwardRef` を書かない。Context は **`<Context value={…}>`**（`.Provider` は書かない）。`use(Context)` は条件分岐の中でも読める。

## 3. ロジックの再利用（カスタムフック・headless）

- **使い回すのは見た目でなくロジック**。「開閉」「選択」「並び替え」「ページ送り」を `useDisclosure()` / `useSelection(items)` のようなフックにし、見た目は呼び出し側で決める。Radix・shadcn が headless（見た目を持たない）なのと同じ考え方。**1 か所でしか使わないものは取り出さない**。
- フックの設計:
  - 名前は `use` で始め、中で別のフックを呼ぶものだけ `use` を付ける（ただの関数に付けない）。
  - **戻り値**: 2 つ以下なら配列（`[value, setValue]`）、3 つ以上ならオブジェクト（`{ items, isPending, fetchNext }`）。呼び出し側が名前を付けられるように。
  - 返す関数・オブジェクトは、**呼び出し側が Effect の依存やメモした子の props に渡しうるなら**同一性を保つ（`useCallback` / `useMemo`）。そうでなければ付けない（`$fdpocket-app-react` §4。メモ化は測ってから）。
  - 引数は 1 つのオプションのオブジェクトにまとめる（`useX({ initial, onChange })`）。
  - **隠れた副作用を持たない**（フックを呼んだだけで通信・保存・遷移しない）。
  - データ取得のフックは Query のフックを**包む**だけで、状態やキャッシュを自前で作り直さない。
- **取得のフックを 1 つの置き場にまとめる**: 画面ごとに同じ `useFindMany` の引数を書かず、`features/orders/hooks.ts` に `useOrders(filter)` として置く（キーと引数が 1 か所になる）。TanStack Query の **`queryOptions`**（キーと取得関数をまとめた型安全な定義）が使える場面は、それを取得・先読み・キャッシュの更新で共有する。キーの組み立てを関数にまとめる「ファクトリ」は公式の標準機能ではなく、小さなアプリでは不要。

## 4. 制御と非制御

- **非制御**（部品が自分の state を持つ。`defaultValue`）を既定にし、**制御**（親が `value` と `onChange` を渡す）にするのは、親が値を知る必要があるとき（入力に応じて別の欄が変わる・保存前の確認）。React の公式も「制御 / 非制御は厳密な技術用語ではない」と言う。要は**値の持ち主を 1 人にする**こと。
- **再利用する部品は両方を受ける**（`value` があれば制御、無ければ内部の state を使う。`onChange` は常に呼ぶ）。**1 つの入力の途中で制御と非制御を切り替えない**（React が警告する）。
- 内部の動きを呼び出し側が差し替えたい高度な部品だけ、**state reducer**（`stateReducer(state, action)` を受け取り、既定の reducer を包む）。アプリの中の部品には要らない。
- ref で外から命令する（`useImperativeHandle`）のは、`focus()`・`scrollTo()`・`reset()` のような**命令でしか表せないもの**だけ。公開する操作は最小限の handle にする。`modalRef.open()` より `<Modal open={open}>` を選ぶ。

## 5. 状態機械（判別共用体 + `useReducer`）

起こりえない組み合わせを**型で作れなくする**。

```ts
type Upload =
  | { status: 'idle' }
  | { status: 'uploading'; progress: number }
  | { status: 'failed'; reason: string }
  | { status: 'done'; fileId: string }

type Action = { type: 'start' } | { type: 'progress'; value: number } | { type: 'fail'; reason: string } | { type: 'finish'; fileId: string }
```

- `isLoading` / `isError` / `isDone` の boolean を並べない。`switch (state.status)` で網羅し、`never` で漏れを検出する。
- 変わり方は reducer に集め、**許される遷移だけ**を書く（`done` から `uploading` へは戻れない、など）。画面の外に出る業務の状態（受注・申請）の遷移は、**サーバー側でも同じ表で守る**（`$fdpocket-app-business-patterns` §1）。
- 手順のある画面（複数ステップの申請・アップロード・予約）に使う。状態の変わり方が 4 種類以上で互いに関係するときに `useReducer`、それ以外は `useState`。外部のライブラリ（xstate など）は足さない。

## 6. Context（使いどころと分け方）

| 使う | 使わない |
|---|---|
| 認証した人・テーマ・ロケール・機能のフラグのような、**変わりにくく広く使う値** | 頻繁に変わる値（入力の途中・スクロール位置）。読んでいる全部の部品が描き直される |
| 複数のパーツが 1 つの親の状態を共有する compound の内部 | 2〜3 段の props の受け渡しを避けるだけ（先に合成: `children` で渡す） |
| テストで差し替えたい依存（時計・API）の注入 | サーバーのデータ（Query に任せる） |

- **状態と、状態を変える関数を別の Context に分ける**（`StateContext` と `DispatchContext`）。変更する側だけの部品が、状態の変化で描き直されない（react.dev「Scaling Up with Reducer and Context」）。
- Context は**使う場所のすぐ上に置く**（アプリ全体を包まない。必要なサブツリーだけ）。値は `useMemo` で安定させる。
- 値と変更の形は**汎用の形**（`{ state, actions, meta }`）にしておくと、同じ見た目の部品を別の状態の源（URL・サーバー・ローカル）につなぎ替えられる（Vercel の composition-patterns「汎用の Context インターフェース」）。
- 取り出すフックは必ず専用のフック（`useOrderFilters()`）にし、Provider の外で呼ばれたら**投げる**。
- **prop drilling はまず悪いものとして扱わない**（Kent C. Dodds）。明示的で、追いやすい。苦しくなってから合成、それでも足りなければ Context。

## 7. URL を状態にする

- **共有・ブックマーク・戻る・再読み込みで残したい状態は URL に置く**: 絞り込み・並び順・検索語・ページ・タブ・開いている行の `id`・開いているダイアログ。TanStack Router の `validateSearch`（zod）で型と既定値を決める。
- URL に置かない: 入力の途中・一瞬だけの hover・秘密の値・巨大な値。
- 更新は `navigate({ search: (prev) => ({ ...prev, page: 1, q }) })`。**絞り込みや並び順を変えたら `page` を 1 に戻す**。入力のたびに履歴を積まない（`replace: true`）。
- 読み取りは `Route.useSearch()` で、描画の中で使う。URL から state にコピーしない（二重管理になる）。
- 画面に出る値は URL の**文字列を検証してから**使う（`?page=abc` で落とさない。不正な値は既定値へ）。

## 8. ダイアログ・シート・確認

- 部品は shadcn の `Dialog` / `Sheet`（フォーカスの閉じ込め・Esc・読み上げが入っている。自作しない）。スマホ幅は下からのシート、`md` 以上は中央のダイアログに自動で変わる（`$fdpocket-app-responsive`）。
- 開閉の状態は、**単純なものは親の `useState`**、**直接開いて共有したい・戻るで閉じたいもの**（編集の画面・詳細）は **URL**（`?dialog=edit&id=3`）。確認だけのダイアログは URL に置かない。
- 閉じる操作は `onOpenChange` に集める。ダイアログの中の送信が終わったら閉じる（失敗したら開いたまま、エラーを中に出す）。**重ねるのは 2 枚まで**。
- ダイアログの中身は、閉じているとき描画しない（`Dialog` は既定でそうする）ので、中でデータを取る部品は開いたときに初めて取る。
- 削除などの確認は `$fdpocket-app-ux-patterns` §4（具体的な件名・動詞のボタン・既定のフォーカスは「やめる」）。

## 9. 表・一覧のパターン

- **取得は URL の状態で駆動**: ページ・並び順・絞り込みを URL（§7）に置き、それを引数に `useFindMany` / `useInfiniteFindMany` を呼ぶ。切り替え中は前のページを残す（`placeholderData: keepPreviousData`）。**並び替え・絞り込みを画面側で全件にかけない**（`$fdpocket-app-scale` §3）。
- **列の定義は部品の外**（モジュールの定数）に置く。描画のたびに作り直さない。
- 行の操作は右端の「…」メニュー、選択して一括操作は選んだ件数を出す（`$fdpocket-app-data-display`）。
- shadcn の `Table` で足りる表に、表のライブラリは足さない（`$fdpocket-app-dependencies`）。列の表示切り替え・複雑な並び替え・行のグループ化が本当に要るときだけ、`@tanstack/react-table`（shadcn の Data Table が使う headless の表。現行は v9 の API）を依存の確認を経て足す。
- 一覧を compound にする（`<List><List.Row/></List>`）と、行の見た目を画面ごとに変えやすい。行の部品（`OrderRow`）は props だけで描ける形にして、Storybook やテストで確かめる。
- **コマンドパレット**（`⌘K`）は、行き先と操作が 10 個を超えるアプリだけ。shadcn の `Command`（cmdk。許可済み）を使い、項目をデータから作る。起動のキー操作は 1 か所の Provider で受ける。タッチの画面には、同じ操作を普通のボタンでも置く。

## 10. Undo と通知

- **戻せる操作**（アーカイブ・完了・非表示）は、確認ダイアログでなく**「元に戻す」付きの通知**（`sonner`。5〜10 秒）。実際の保存はその時間のあとに行うか、アーカイブの列（`archivedAt`）を立てるだけにして、元に戻す操作でそれを外す（`$fdpocket-app-business-patterns` §4）。
- 本当の Undo/Redo（図形・文章の編集）は、`{ past, present, future }` を持つ reducer か、「やったこと」と「やり直す方法」の組（command）の履歴で作る。業務アプリの普通の画面には要らない。
- **通知（toast）は完了の知らせだけ**。行動が要るエラーは、その場（欄の下・画面の上）に出し、通知だけで済ませない。通知は 1 か所の `Toaster` に集める（画面ごとに作らない）。読み上げのため `role="status"`（sonner が付ける）。

## 11. 機能ごとのフォルダー（bulletproof-react の原則）

```
apps/<slug>/src/
  routes/            # URL とルートの定義だけ（薄く）
  features/<名前>/   # 機能（orders・customers）
    components/      # この機能の部品
    hooks.ts         # この機能のデータ取得・操作のフック
    schema.ts        # 入力の検証（zod。ZModel と同じ規則）
    index.ts         # 外に見せるものだけ（任意）
  components/        # 業務を知らない共通の部品（複数の App で使うものは packages/ui）
  lib/               # 日付・金額・URL の補助
```

- **機能どうしで直接 import しない**（`features/orders` が `features/customers/components/…` を読まない）。必要なら共通へ引き下げるか、ルートで 2 つを組み合わせる。依存の向きは **共通 → 機能 → ルート** の一方向。
- 機能の中の置き場は、**使う場所の近く**に（そのコンポーネントだけが使う補助はそのファイルの隣）。共通にするのは 3 回目から。
- **`index.ts` で全部を再公開する「樽」を避ける**（Vite の分割読み込みを妨げ、循環の元になる）。
- App をまたぐ共有は `packages/`（`$fdpocket-app-structure`）。命名: コンポーネントは `PascalCase`、フックは `useCamelCase`、コールバックの props は `onX`、真偽は `isX` / `hasX`。名前は**役割**（`OrderTable`）で付ける。

## 12. テストしやすい形（Storybook と Vitest の使い分け）

- 見せる部品（props だけで描ける）は **Storybook の状態ごとの例**と、ふるまいの確認（押すと `onX` が呼ばれる）で確かめる。**ロールとラベルで要素を探す**（`getByRole('button', { name: '保存' })`）。内部の state・class 名・スナップショットを確かめない（Testing Library の指針: 「使われ方に近いほど確かさが増す」）。
- ロジック（reducer・検証・日付と金額の計算・URL の読み取り）は**純粋な関数にして単体テスト**する（`$fdpocket-app-testing`）。
- Context を使う部品は、テストで Provider に差し替えを渡せる形にする（§6 の注入）。

## 13. アンチパターン

| 書き方 | 代わりに |
|---|---|
| 1 つの Context に何でも入れる | 変わる頻度で分ける。サーバーのデータは Query |
| 3 つ以上の boolean で見た目を切り替える | 列挙の `variant` か、名前をつけた別の部品 |
| props を 3 段以上渡して同じ値を中継する | まず `children` の合成、それから Context |
| 「親の state を子の state にコピーして Effect で同期」 | 1 か所だけが持つ（持ち上げる）か `key` で作り直す |
| 巨大な Effect・Effect の連鎖 | 1 つの Effect は 1 つの役目。ユーザー操作はハンドラへ（`$fdpocket-app-react` §3） |
| 部品の中で部品を定義する | 外に出す（毎回作り直され、入力の途中が消える） |
| 配列の index を `key` にする | 安定した `id` |
| 制御と非制御の切り替え | 持ち主を 1 人に決める |
| どこでも `useMemo` / `memo` | **測ってから**。React Compiler は安定しているが、使うのは明示的に有効にしたときだけ。既存のメモ化は消さない |
| 画面ごとに同じ見た目のクラスの文字列をコピー | `packages/ui` の部品か `variant` |
| 1 つの部品が取得・整形・表示・保存を全部担う | 取得と表示を分ける（§3・`$fdpocket-app-react` §1） |

## 14. 作り終えたら

- [ ] 同じ形が 3 回以上あるところだけをパターンにした（早すぎる抽象化をしていない）
- [ ] 見た目の違いを boolean の増殖で表していない（compound・variant・別の部品）
- [ ] 値の持ち主が 1 人で、制御と非制御を混ぜていない
- [ ] 状態の組み合わせを判別共用体で表し、`switch` が網羅されている
- [ ] 共有したい・戻したい状態が URL にあり、変更時にページが 1 に戻る
- [ ] ダイアログ・シートは shadcn の部品で、フォーカスが戻る。重ねていない
- [ ] 機能どうしで直接 import していない。樽の `index.ts` を作っていない
- [ ] 戻せる操作は「元に戻す」、戻せない操作は具体的な確認
