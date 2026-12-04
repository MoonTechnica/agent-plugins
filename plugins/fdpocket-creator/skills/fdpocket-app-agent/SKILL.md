---
name: fdpocket-app-agent
description: AI に任せて、調べる・まとめる・記録するなど複数の手順をアプリの機能で自動で進めるとき（「AI に任せて」「エージェント」「自動で調べて登録」）。project.yaml の agents と client.agent の使い方。費用は始めた利用者のクレジット。
---

# エージェント（`client.agent`）

`infra/project.yaml` の `agents` に宣言したエージェント（指示文・道具・上限）を **Platform が動かす**（spec §2・§3.12）。
道具は同じ Project の `kind: mcp` の App のツール（`$fdpocket-app-mcp`）で、エージェントは**始めた本人の権限で**ツールを呼ぶ。
ループ・再開・モデル呼び出し・費用の計算は Platform が持つので、Agent が書くのは宣言・指示文・ツール・画面だけ。
**費用は始めた本人のクレジット**（モデル呼び出しごと。回数の制限は無く、上限はクレジットと `maxTurns`・`maxDuration`）。

## 1. 使うかどうか

| 頼まれたこと | 作り方 |
|---|---|
| 「AI に任せて」調べる → まとめる → 登録する、のように**アプリの機能を何手か使って**仕事を進める。画面を閉じても続けたい | `client.agent`（このSkill） |
| 1 回の問いに 1 回で答える（要約・分類・下書き・チャット） | `client.ai.chat`（`$fdpocket-app-ai`）。道具が要らないならエージェントにしない |
| 独自のフレームワーク（Mastra など）で道具やストリーミングを細かく組みたい | `client.ai.openai()` を api で（`$fdpocket-app-ai` §3a） |
| 外部の AI クライアント（Claude など）から利用者がアプリを使う | `kind: mcp` の App だけ（`$fdpocket-app-mcp`）。エージェントの宣言は要らない |

## 2. 宣言（`infra/project.yaml`）

```yaml
apps:
  web:
    kind: web
    capabilities:
      models: { note: [read, create, update] }
      agent: { run: true }              # 画面から始める（費用は始めた本人）
  assistant:
    kind: mcp                           # 道具の正本。外部の AI に出すツールと同じもの
    capabilities:
      models: { note: [read, create, update] }
agents:
  researcher:
    instructions: researcher            # ai/researcher.md（ai.instructions に書かなくてよい）
    model: auto
    mcp: write                          # read なら readOnlyHint のツールだけ
    tools: [search_notes, create_note]  # 省略で scope 内の全部
    webSearch: false
    maxTurns: 20
    maxDuration: 30m
```

- **道具は mcp の App が正本**。エージェントのためだけの別の API を作らない（同じツールを外部の AI にも出せる）。
  ツールの切り方・`scope`・説明文は `$fdpocket-app-mcp` に従う。
- **`mcp: read | write` の選び方**: 調べてまとめるだけなら `read`（書くツールが道具に入らない）。登録・更新まで任せるときだけ
  `write`。さらに絞るなら `tools` に名前を並べる。
- `maxTurns` は仕事に要る手数の 2 倍くらい、`maxDuration` は実際にかかる時間の 2〜3 倍。暴走の止めであって、節約の手段ではない。
- `maxDuration` は run が始まってから数える。同じ `session` の run は 1 つずつ動き、前の run を `maxDuration` より長く待つと
  始まらずに `expired`（`error.code = 'queue_timeout'`）になる。続けて何件も頼む画面では、前の回答を待ってから次を送るか、
  別の `session` にする。
- api / jobs / python から始めるなら、その App の `servicePermissions` に `agent.run`（`agents` が無い `agent.run`、
  `agent.run` が無い `agents` は書けない）。onFinish を受ける jobs の App は `jobs.consume` と、結果を `get` で読むための
  `agent.run` の両方（`agent.run` が無いと `get` が FORBIDDEN になる。python の `onFinish` と同じ）。結果を DB・Storage に
  保存するなら `jobs.data` も（無いと `forJob(job).db` が FORBIDDEN。依頼者と、run を始めた App の権限で読み書きする。
  cron から始めた run は依頼者が居ないので DB・Storage は使えない。保存は mcp の道具で行う）。
- **`realtime` に `agent` の channel を書かない・Platform のモデルを自分で宣言しない**。進み具合は Platform が送る。

## 3. 同期と非同期の選び方

| 場面 | 使うもの |
|---|---|
| 画面で押して、数十秒〜数分で終わる | `client.agent.run`（待ちながら文字と作業を受け取る） |
| 長くかかる・画面を閉じてもよい・あとで結果を見る | `client.agent.start` で受付だけ受け取り、`runId` を自分の行に残す。進み具合は `watch`、終わりは onFinish |
| api の App から | `asUser(request).agent`。api の応答時間に収まるよう `wait` を短くするか `start` |
| jobs から（定期実行・onFinish の続き） | `forJob(job).agent`（払うのはそのジョブの払う人。cron は Project の持ち主） |

**`run` は `wait`（既定 120 秒・最大 15 分）を過ぎると `{ status: 'running', runId }` を返す**（例外ではない）。
必ず扱い、`watch` に切り替える。

```tsx
// apps/web/src/routes/research.tsx
import { useAgentRun, useProjectClient } from '@workspace/miniapp-sdk/react'
import { useState } from 'react'

export function Research() {
  const client = useProjectClient()
  const [runId, setRunId] = useState<string | null>(null)
  const run = useAgentRun(runId)                         // status・messages・draft・activities・credits・error

  async function startResearch(input: string) {
    const accepted = await client.agent.start({ agent: 'researcher', input })
    setRunId(accepted.runId)                             // 開き直しても続きを見られるよう、要るなら自分の行にも残す
  }
  // run.activities は動いている作業（ツール・Web 検索・考え中）。吹き出しではなく、進み具合の行として出す
  // run.draft は生成途中の文字、run.messages は確定したメッセージ（AgentMessage: id・role・text）
  // run.status が failed / expired なら run.error を、次に何をすればよいか分かる言葉で出す
}
```

- 同期で書くなら `const res = await client.agent.run({ agent, input, wait: 60_000 })`。待っている間の様子は返り値の `view`
  （`getState()`・`subscribe()`）、終わったら `res.status` で分ける（`completed` なら `res.output`、`running` なら
  `setRunId(res.runId)` で `watch` に移る）。
- **ポーリングしない**。`watch`（React は `useAgentRun`）は購読を始めたとき・つなぎ直したときに 1 回だけ今の状態を読み、
  後は届いた分を重ねる。終わったら自動で閉じる。
- 終わった作業は `keepFinishedMs`（既定 4 秒）で `activities` から消える。作業の履歴を残したいなら自分で保存する（§4）。
- 表示の部品は SDK に無い。吹き出し・作業の行・止めるボタン（`client.agent.cancel(runId)`。それまでの費用は戻らない）を
  アプリの UI（`$fdpocket-app-ui`）で作る。

## 4. 結果の保存はアプリが決める

**Platform はアプリの DB に会話も結果も書かない**。残すかどうか・どの形で・誰に見せるかを、アプリの要件に合わせて決める
（`$fdpocket-app-data-model`）。典型は次のどちらか:

- 同期: `run` の結果（`output`・`json`）をそのまま自分のモデルに保存する。
- 非同期: onFinish の jobs で `get` した結果を保存する。

```yaml
apps:
  api:   { kind: api,  servicePermissions: [agent.run] }
  batch: { kind: jobs, servicePermissions: [jobs.consume, agent.run, jobs.data] }   # agent.run: get で結果を読む。jobs.data: 保存する
```

```ts
// apps/api/src/index.ts — 受付だけ返し、runId を残す（その利用者が払う）
const me = server.asUser(request)
const accepted = await me.agent.start({
  agent: 'researcher',
  input,
  idempotencyKey: `research:${reportId}`,                 // 押し直しで 2 回始めない
  onFinish: { app: 'batch', handler: 'researchDone' },
})
await me.db.report.update({ where: { id: reportId }, data: { runId: accepted.runId } })
```

```ts
// apps/batch/src/index.ts — payload は { runId, status }。出力は get で読む
import { agentRunFinished, createServerClient } from '@workspace/miniapp-sdk/server'
import type { SchemaType } from '@workspace/sdk'

export default {
  async queue(job, env) {
    if (job.handler !== 'researchDone') return
    const done = agentRunFinished.wire.parse(job.payload)
    const asJob = createServerClient<SchemaType>({ env }).forJob(job)
    const run = await asJob.agent.get(done.runId)
    await asJob.db.report.updateMany({
      where: { runId: done.runId },
      data: done.status === 'completed' ? { body: run.output, state: 'done' } : { state: 'failed' },
    })
  },
}
```

- onFinish は成功でも失敗（`failed` / `cancelled` / `expired`）でも 1 回届く。失敗も記録し、画面で次の手を案内する。
- 会話を続けるときは同じ `session` を渡す（続きを使えるのは同じ依頼者だけ）。**会話を保存しているアプリは、自分のデータを
  消すときに `client.agent.deleteSession(session)` も呼ぶ**。
- 消した会話の run も `get` で状態・`credits` は読めるが、`output` と `messages` は空になる（回答を残すならアプリの DB に先に保存する）。

## 5. 画面で必ずすること

- 始める前に、何をするか・費用は本人のクレジットであることを短く示す。押したときだけ始める（画面を開いただけで始めない）。
- `running` を必ず扱う（待ちきれなかったら `watch` で続きを見せる。止めるボタンを置く）。
- 残高不足は `QUOTA_EXCEEDED`（`client.ui.openCredits()` へ案内）、匿名・宣言に無い・同意前は `FORBIDDEN`。
  コードだけを出さず、次に何をすればよいか分かる言葉で出す（`$fdpocket-app-ux-writing`）。
- 会話の一覧を作るなら、自分のモデルに保存したものをページングで出す（`$fdpocket-app-data-display`）。

## 6. 試し方（`kit dev`）

- `kit dev` は手元で本物のエージェントの実行部分（Platform と同じもの）を動かし、道具は手元の mcp の App を呼ぶ。
  費用は引かれず、AI の応答は模擬（最初の道具を見本の引数で 1 回呼び、入力をそのまま返す）。宣言・権限・画面の流れ
  （`start` → `watch` の作業の行 → `completed`）と onFinish の jobs をここで確かめる。
- 本物のモデルの答えの質は、プレビュー（制作画面）で確かめる。
- 開発者パネルで主体を切り替え、匿名では始められないこと・本人の権限でしかツールが動かないことを確かめる。
