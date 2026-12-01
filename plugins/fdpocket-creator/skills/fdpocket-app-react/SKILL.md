---
name: fdpocket-app-react
description: React の書き方。コンポーネントの分け方、状態の置き場、Effect を書かない、測ってからのメモ化、Suspense とエラー境界、フォーム。画面のコードを書く・直すときに使う。
---

# React で壊れにくく書く

*画面の技術的な約束（ルート・データ取得・状態の表示）は `$fdpocket-app-ui`、見た目は `$fdpocket-app-visual`、データ量への備えは `$fdpocket-app-scale`。ここでは **React のコードの書き方**を決める。*
一次情報: React 19 の公式ドキュメント（react.dev の「Thinking in React」「You Might Not Need an Effect」「Choosing the State Structure」「Rules of React」）、TanStack Query v5 / Router の公式。

目的は、**機能を足しても・データが増えても・画面を直しても壊れないコード**。凝った書き方より、読んで分かる書き方を選ぶ。

## 1. コンポーネントの分け方

- **1 つのコンポーネントは 1 つの役目**。目安は 150 行以下・JSX の入れ子 4 段以下。超えたら、名前を付けられるまとまり（`TaskRow`・`TaskFilters`）に切り出す。
- 置き場は 3 種類に分ける。
  | 種類 | 役目 | 置き場 |
  |---|---|---|
  | ルート（`routes/*.tsx`） | URL から値を読み、データを取り、部品を並べるだけ | `apps/<slug>/src/routes/` |
  | 機能の部品 | その業務の見た目と操作（`TaskList`・`OrderForm`） | `apps/<slug>/src/features/<名前>/` |
  | 共通の部品 | 業務を知らない見た目（ボタン・表・空の画面） | `packages/ui`（複数の App で使うもの。`$fdpocket-app-structure`） |
- **データを取る部品と、見せる部品を分ける**。見せる部品は props だけで描ける（`TaskRow({ task, onToggle })`）ので、テストと見直しが楽。取る部品（ルートか `*Container`）が `useInfiniteFindMany` を呼び、結果を渡す。
- **合成（children・スロット）を props の分岐より先に使う**。`<Card><CardHeader/>…</Card>` の形。`variant` の boolean を 3 個以上足したくなったら、別のコンポーネントに分ける（`<PrimaryButton isLarge isLoading isIcon…>` を作らない）。
- 中で別のコンポーネントを**定義しない**（`function Parent() { function Child() {…} }`）。親が描き直されるたびに子が作り直され、入力の途中の状態が消える。
- 1 ファイル 1 コンポーネントが基本。小さな補助の部品は同じファイルに置いてよい。`index.ts` で全部を再公開する「樽」は作らない（読み込みが増え、循環の元になる）。
- props は**必要な値だけ**を渡す（`task` 全体でなく `title` と `done` で足りるなら、それだけ）。props を 7 個以上受けたら、分け方を疑う。深く何段も同じ値を中継するなら、Context か合成で解く。
- 行の型は SDK のフックの戻り値から取る（`type Task = NonNullable<ReturnType<typeof useTasks>['data']>[number]` のように、データを返す小さなフックを 1 つ作り、その型を使う）。手で同じ形の型を書き直さない（ZModel を直したとき食い違う）。

## 2. 状態はどこに置くか

**状態は最小にし、置き場を 1 つに決める。** 先に下の表で置き場を決めてから `useState` を書く。

| 状態の種類 | 置き場 | 例 |
|---|---|---|
| サーバーのデータ | **TanStack Query**（`useClientQueries` のフック）。`useState` や Context に写して持たない | 一覧・詳細 |
| 画面の状態で、共有・戻る・読み直しで残したいもの | **URL**（TanStack Router の `validateSearch`） | 絞り込み・並び順・タブ・開いている行の id・ページ |
| フォームの入力の途中 | フォームの部品の中（`useState`）か `<form>` の `FormData`。長いものは下書きとして保存（`$fdpocket-app-ux-patterns` §2） | 入力欄 |
| 1 つの部品だけの見た目の状態 | その部品の `useState` | 開閉・ホバー・編集中 |
| 離れた部品が共有する、画面だけの状態 | 最も近い共通の親へ持ち上げる → それでも遠いなら Context（値が変わりにくいものだけ） | 選択中の行 |

- **計算で出せる値を state に入れない**。`filtered`・`total`・`isEmpty` は描画の中で計算する（`const done = tasks.filter(t => t.done)`）。state と元の値が食い違うバグの原因になる。
- **同じ情報を 2 か所に持たない**。「選択中の `task` オブジェクト」ではなく「選択中の `taskId`」を持ち、描くときに一覧から引く（一覧が更新されても古い中身が残らない）。
- state は**まとめて 1 つの意味**にする。`isLoading` / `isError` / `isDone` の boolean を並べず、`status: 'idle' | 'saving' | 'error'` のように排他的な値にする。起こりえない組み合わせを作らない。
- グローバルな状態管理のライブラリ（Redux・Zustand など）は足さない。サーバーのデータは Query、画面の状態は URL と props で足りる（`$fdpocket-app-dependencies`）。
- Context の値はオブジェクトを毎回作ると、読んでいる部品が全部描き直される。値が変わるものと変わらないもの（`user` と `setUser`）は Context を分ける。
- `useReducer` は、状態の変わり方が 4 種類以上あり互いに関係するとき（複数ステップの手続き）だけ。

## 3. Effect を書かない（書くのは外の世界とつなぐときだけ）

`useEffect` は **React の外のもの（ブラウザの API・タイマー・購読・外部ライブラリ）と同期するための逃げ道**。次は Effect を書かずに済む。

| やりたいこと | Effect でなく |
|---|---|
| 渡された値から別の値を作る | 描画の中で計算する（重いと測れたときだけ `useMemo`） |
| ボタンを押したときの処理 | **イベントハンドラ**に書く（`onClick` の中で保存・移動） |
| props / state が変わったら state をリセット | 部品に **`key={id}`** を渡して作り直す |
| データを取る | **`useFindMany` など Query のフック**（Effect の中で `fetch` しない。二重取得・競合・古い結果の表示が起きる） |
| 保存に成功したあと一覧を直す | 書き込みのフックが関係するクエリを自動で読み直す（`$fdpocket-app-ui` §2） |
| 親に変更を知らせる | 変更を起こしたイベントハンドラの中で親の関数を呼ぶ（更新が 1 回にまとまる） |
| 初回だけ 1 回実行（アプリの初期化） | モジュールの先頭か `main.tsx`（Effect に空配列で書かない） |

- 本当に要るとき（`addEventListener`・`IntersectionObserver`・タイマー・`document.title`）は、**片付けを返す**（`return () => …`）。依存配列は**使っている値を全部**書く（省略や `// eslint-disable` で黙らせない。値が増えすぎるなら Effect の役目を疑う）。
- Effect の中で state を更新して連鎖させない（A が変わる → Effect → B を更新 → Effect …）。1 つのハンドラで決める。
- 開発では React が Effect を 2 回動かす（片付けが正しいかの確認）。1 回目と 2 回目で結果が変わるなら、片付けが足りない。

## 4. レンダーを速くする（測ってから）

React 19 は多くの場合、何もしなくても十分に速い。**先に測り、効くところだけ**直す。

1. 最初に効くのは**描く量を減らすこと**: 一覧のページング（`$fdpocket-app-scale` §2）・重い部分を画面の下へ遅らせる・使わない列を取らない。
2. 次に**状態を使う場所の近くへ下げる**。入力の途中の state を画面全体の親に置くと、1 文字ごとに画面全体が描き直される。入力欄を持つ小さな部品に切り出す。
3. 重い**描画**を入力中に遅らせるなら `useDeferredValue`（入力は即座に、重い一覧は遅れて更新）。**重い子を `memo` で包まないと効かない**。`useDeferredValue` は**デバウンスではない**（通信は 1 キーごとに出る）ので、通信を減らすのは入力値のデバウンスと `keepPreviousData`（§6）。画面遷移や大きな更新は `startTransition` / `useTransition`（`isPending` で表示済みの内容を fallback で隠さない）。
4. 再描画を減らす構造の工夫を、メモ化より先に（`children` を props で受ける・state を使う部品の中に置く・子へはオブジェクトでなく値を渡す）。`useMemo` / `useCallback` / `memo` は **React DevTools の Profiler で遅いと分かった箇所だけ**。全部に付けない（比較の費用と読みにくさが増える）。付けるなら理由をコメントに 1 行書く。
5. **リストの `key` は安定した一意の id**（`task.id`。`map` の最も外側の要素に付ける。`key` は props に渡らないので、id が要るなら別の props で渡す）。**配列の index を使わない**（並べ替え・途中の削除で入力の途中が別の行に移る）。`Math.random()` は禁止（毎回作り直される）。
6. JSX の中で毎回新しい**オブジェクト・配列・関数**を、メモした子へ渡さない（メモが無駄になる）。そもそもメモしていない部品なら気にしない。
7. 画面ごとに分割して読み込む（ひな形の `vite.config` で TanStack Router のプラグインの `autoCodeSplitting: true` が有効。外れていないか確かめる）。重い部品（グラフ・エディタ）は `lazy()` + `<Suspense>` で、開くときに読む。
8. 画像は `width` / `height`（または `aspect-ratio`）を指定してレイアウトのずれを防ぐ。画面の外の画像は `loading="lazy"`。

## 5. 読み込みとエラーを部品の境で受ける

- **`<Suspense fallback={<Skeleton/>}>`** を、データを待つ部品の**すぐ外**に置く。Suspense が反応するのは `lazy`・`use`・**`useSuspenseQuery`**（や loader での先読み）だけで、通常の `useQuery` や Effect の取得では fallback が出ない（その場合は `isPending` でスケルトンを出す。描画中に作った Promise を `use` に渡さない）。（画面全体を 1 つの Suspense で包むと、一部が遅いだけで全体が消える）。フォールバックは実寸に近いスケルトン（`$fdpocket-app-ui` §3）。
- **エラー境界**（TanStack Router の `errorComponent`。全ルート共通なら `createRouter({ defaultErrorComponent })`）を置く。1 つの画面の失敗でアプリ全体を真っ白にしない。エラーの画面には**再試行**（loader のエラーは `reset` だけでは loader が動き直らないので `router.invalidate()` も呼ぶ）と**ホームへ戻る**を出し、`SdkError` の `code` で文言を出し分ける（生の `message` を見せない）。
- 描画中に投げられるエラーは境界が受ける。**イベントハンドラと非同期の失敗は境界が受けない**ので、`useMutation` の `onError` / `try/catch` で状態に入れて画面に出す（`catch {}` で握りつぶさない）。
- `Promise` を `useEffect` の中で投げっぱなしにしない（`unhandledrejection`）。`await` の失敗は必ず画面か状態に反映する。

## 6. フォームと入力

- 入力欄は **`<label htmlFor>` と対**にする（placeholder をラベル代わりにしない）。`<form onSubmit>` で送り、Enter で送信できるようにする。ボタンは `type="submit"`（`<div onClick>` にしない）。
- **非制御（`defaultValue` + `FormData`）を既定**にし、1 文字ごとに別の部品へ反映したいとき（文字数の表示・入力に応じた絞り込み）だけ制御（`value` + `onChange`）。React 19 の `<form action>` と `useActionState` / `useFormStatus` が使える場面は、送信中の無効化と結果の表示を任せてよい。**action が終わると非制御の欄は自動でリセットされる**（検証エラーで返したときも）ので、入力を残したい欄は送った値を `defaultValue` に渡す（または `requestFormReset` を使う）。`useFormStatus` は `<form>` の**子**の部品でしか使えない。
- 検証は**サーバー（ZModel）と同じ規則**を `zod` の 1 つの定義で書き、画面でも同じものを使う（`$fdpocket-app-ux-patterns` §2）。画面だけの検証を守りにしない。
- **二重送信を防ぐ**: 送信中はボタンを無効にし、作成は `client.idempotent(key)` で送る（`$fdpocket-app-ui` §2）。
- 数値の入力は `type="number"` でなく `inputMode="numeric"` + 文字列で受け、送る直前に `Number()` と範囲を検証する（スクロールで値が変わる・`e` が入る問題を避ける）。
- 検索ボックスは 300ms ほど待ってから問い合わせ（入力値を遅らせる小さなフックでデバウンスする。`useDeferredValue` は通信を減らさない）、前の結果を消さない（`placeholderData: keepPreviousData`）。

## 7. データ取得と楽観的更新

- 取得は Query のフックだけ（Effect の取得でも動くが、競合・キャッシュ・ウォーターフォールを自前で解くことになる）。外の購読（`window` のサイズ・ストア）は Effect で手動購読せず `useSyncExternalStore`。**ウォーターフォール**（親が取り終わってから子が取り始める）を避け、1 画面で要るデータは同じ階層でまとめて取る（ルートの `loader` で先読みしてよい）。
- 読み込み中の古い値を出し続けたい（ページの切り替え）なら `placeholderData: keepPreviousData`。**エラー時に `?? []` で空の一覧に見せない**（`$fdpocket-app-ui` §3）。
- 完了のチェック・お気に入りのような**小さな操作は楽観的更新**: 押した瞬間に見た目を変え、失敗したら戻して理由を出す（`useMutation` の `onMutate` で **`cancelQueries`** してから前の値を控えて書き換え、`onError` で戻し、**`onSettled` で読み直す**。React 19 の `useOptimistic` は Transition か Action の中で呼ぶ）。書き込みは既定で再試行されない。冪等な操作（`idempotent` の鍵つき）だけ `retry` を付ける。保存が見えない操作（設定）は楽観的にしない。
- 同じデータを複数の部品が読むときは、**同じクエリ**を呼ぶ（Query が 1 回にまとめる）。値を props で運ぶ代わりに、各部品で同じフックを呼んでよい。
- `staleTime` を 0 のままにしない: 変わりにくい一覧（マスタ・設定）は 30〜60 秒の `staleTime` を付け、画面を行き来するたびの再取得を減らす。

## 8. アクセシビリティとテストしやすさ

- 操作できるものは `<button>` / `<a>` / `<input>`（`<div onClick>` にしない。`$fdpocket-app-accessibility`）。アイコンだけのボタンには `aria-label`。
- 状態の変化（保存した・エラー）は `role="status"` / `role="alert"` で読み上げる。ダイアログを開いたらフォーカスを中へ、閉じたら開いたボタンへ戻す（`Dialog` / `Sheet` の部品が行う）。
- 見せる部品は props だけで決まる形にし、Vitest で**ふるまい**を確かめる（「押すと `onToggle` が呼ばれる」。内部の state や class 名は確かめない。`$fdpocket-app-testing`）。
- `data-testid` は最後の手段。ラベル・ロール（`getByRole('button', { name: '保存' })`）で探せる作りにするのが、誰でも使える作りと同じ。

## 9. やってはいけないこと（早見表）

| 書き方 | 起きること | 代わり |
|---|---|---|
| `useEffect` の中で `fetch` / SDK を呼ぶ | 二重取得・競合・古い結果 | Query のフック |
| 取った一覧を `useState` に写す | 更新が反映されない | Query の結果をそのまま使う |
| `key={index}` / `key={Math.random()}` | 入力の途中が別の行に移る・毎回作り直し | `key={item.id}` |
| 描画の中で**他の部品の更新**・ミューテーション・通信 | 無限ループ・描画の二重実行で壊れる（自分の state を描画中に調整するのは認められるが、まず `key` や計算で済ませる） | イベントハンドラ |
| 親が子の中で関数を再定義する | 入力の途中が消える | 外に出す |
| props の配列・オブジェクトを直接書き換える（`arr.push` / `obj.x = 1`） | 再描画されない | `[...arr, x]` / `{ ...obj, x: 1 }`（新しい値を作る） |
| 非同期の失敗を `catch {}` で握りつぶす | 失敗に気づけない | 状態に入れて画面に出す |
| `dangerouslySetInnerHTML` に利用者の入力 | XSS | 文字として表示する。どうしても HTML なら `DOMPurify` 相当の無害化（`$fdpocket-app-dependencies` で足す） |
| 巨大な 1 コンポーネント（500 行） | 直すたびに別の所が壊れる | §1 の分け方 |
| `any` / `as unknown as X` で型を黙らせる | ZModel を直しても気づけない | `schema` から型を取る |
| `document.getElementById` / `querySelector` で DOM を直接触る | React の描画とずれる | `ref` |
| `localStorage` を描画の中で読む | サーバー側の描画・テストで落ちる | `try/catch` で包み、初期値付きの小さなフックにする |

## 10. 作り終えたら

- [ ] 状態の置き場を §2 の表で決めた（サーバーのデータを state に写していない・計算で出せる値を state にしていない）
- [ ] `useEffect` は外の世界とつなぐものだけで、片付けがあり、依存が全部書いてある
- [ ] リストの `key` が安定した id。index・乱数を使っていない
- [ ] データを待つ部品の外に `Suspense`、ルートに `errorComponent`。非同期の失敗が画面に出る
- [ ] フォームは label と対・Enter で送れる・二重送信を防ぐ・検証が ZModel と同じ
- [ ] 500 行を超えるコンポーネントと、7 個を超える props が無い
- [ ] メモ化（`useMemo` / `useCallback` / `memo`）は測った箇所だけ
- [ ] 一覧は `$fdpocket-app-scale` のページングの原則を守っている
