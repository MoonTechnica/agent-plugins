import { z } from 'zod';
import { AI_MESSAGE_MAX_BYTES } from "./ai.js";
import { contract } from "./contract.js";
import { sdkErrorCode } from "./errors.js";
import { AGENT_NAME_PATTERN, APP_SLUG_PATTERN } from "./manifest.js";
import { REALTIME_LIMITS } from "./realtime.js";
/**
 * Managed Agent（`client.agent`。docs/designs/app-platform/project-agent.md §3）の SDK と Gateway・AgentSession DO の契約。
 * Pi の型・イベントの形は出さない（§2）。イベントは SSE（同期）と Realtime の `agent` channel の Broadcast（非同期）で同じ形（§3.5）。
 */
export const AGENT_RUN_STATUSES = [
    'accepted',
    'running',
    'completed',
    'failed',
    'cancelled',
    'expired',
];
/** 終わった状態（これ以上変わらない） */
export const AGENT_RUN_FINAL_STATUSES = [
    'completed',
    'failed',
    'cancelled',
    'expired',
];
/** 同期の `run` が待つ時間（ms）。過ぎたら `status: 'running'` を返す（§3.2） */
export const AGENT_RUN_WAIT_DEFAULT_MS = 120_000;
export const AGENT_RUN_WAIT_MAX_MS = 15 * 60_000;
export function agentRunWaitMs(wait) {
    return wait === undefined ? AGENT_RUN_WAIT_DEFAULT_MS : Math.min(wait, AGENT_RUN_WAIT_MAX_MS);
}
/** 会話（Pi のセッション）の ID。ミニアプリが決めてよい（省略で Platform が作る） */
export const AGENT_SESSION_PATTERN = /^[A-Za-z0-9_.:-]{1,64}$/;
export const agentRunRequestSchema = z.strictObject({
    /** `project.yaml` の `agents` のキー */
    agent: z.string().regex(AGENT_NAME_PATTERN),
    /** テキスト。添付は `fdpocket-file:<fileId>`（project-ai.md §3.2 と同じ）。上限は AI の 1 ターンと同じ */
    input: z
        .string()
        .min(1)
        .refine((text) => new TextEncoder().encode(text).byteLength <= AI_MESSAGE_MAX_BYTES, 'input is too long'),
    session: z.string().regex(AGENT_SESSION_PATTERN).optional(),
    /** 同じキーは同じ run を返す */
    idempotencyKey: z
        .string()
        .regex(/^[A-Za-z0-9_.:-]{1,128}$/)
        .optional(),
    /** 同期で待つ上限（ms）。`agentRunWaitMs` でクランプする。非同期の `start` では使わない */
    wait: z.number().int().nonnegative().optional(),
    /** 終わったら jobs の App へ配送する（宛先は `jobs.consume` を持つ jobs の App。受付で確かめる） */
    onFinish: z
        .strictObject({
        app: z.string().regex(APP_SLUG_PATTERN),
        handler: z.string().regex(/^[A-Za-z_$][A-Za-z0-9_$]{0,63}$/),
    })
        .optional(),
});
const errorShape = (o) => o.object({ code: z.string(), message: z.string().nullable() });
/** 受付（`start` の応答。`accepted` が確定してから返る） */
export const agentRunAccepted = contract((o) => o.object({ runId: z.uuid(), session: z.string(), status: o.enum(AGENT_RUN_STATUSES) }));
/**
 * 同期の `run` の結果（§3.2）。`running` は `wait` を過ぎた（以後は `watch` / `get` で受ける）。
 * 判別子 `status` は閉じた値（`type` と同じ扱い。状態を足すときは契約番号を上げる）
 */
export const agentRunResult = contract((o) => z.discriminatedUnion('status', [
    o.object({
        status: z.literal('completed'),
        runId: z.uuid(),
        output: z.string(),
        json: z.unknown().optional(),
        credits: z.number().nonnegative(),
        model: z.string(),
    }),
    o.object({
        status: z.enum(['failed', 'cancelled', 'expired']),
        runId: z.uuid(),
        error: errorShape(o),
        credits: z.number().nonnegative(),
    }),
    o.object({ status: z.literal('running'), runId: z.uuid() }),
]));
export const AGENT_MESSAGE_ROLES = ['user', 'assistant'];
export const AGENT_ACTIVITY_KINDS = ['tool', 'web_search', 'thinking', 'model'];
export const AGENT_ACTIVITY_STATES = ['running', 'succeeded', 'failed', 'cancelled'];
/** 作業の入力・結果の要約（Platform が作る。全文は UI に流さない。§3.5） */
export const AGENT_ACTIVITY_SUMMARY_MAX_CHARS = 200;
const messageShape = (o) => o.object({ id: z.string(), role: o.enum(AGENT_MESSAGE_ROLES), text: z.string() });
const summaryShape = (o) => o.invariant(z.string().nullable(), (value, ctx) => {
    if (value !== null && value.length > AGENT_ACTIVITY_SUMMARY_MAX_CHARS)
        ctx.addIssue({ code: 'custom', message: 'summary is too long' });
});
/** 作業（エフェメラルな表示。始まりと終わりで同じ `id`） */
const activityShape = (o) => o.object({
    id: z.string(),
    kind: o.enum(AGENT_ACTIVITY_KINDS),
    name: z.string(),
    /** 人が読む名前（MCP の `annotations.title`。無ければツール名） */
    title: z.string(),
    state: o.enum(AGENT_ACTIVITY_STATES),
    detail: summaryShape(o),
    result: summaryShape(o),
    startedAt: z.string(),
    endedAt: z.string().nullable(),
});
/** 全イベントに付く: どの run か・run の中の通し番号（受け手が順序と欠けを判別する。欠けたら `get` で読み直す） */
const eventBase = { runId: z.uuid(), seq: z.number().int().nonnegative() };
const eventOptions = (o) => [
    o.object({
        type: z.literal('status'),
        ...eventBase,
        status: o.enum(AGENT_RUN_STATUSES),
        error: errorShape(o).nullable(),
    }),
    o.object({
        type: z.literal('text.delta'),
        ...eventBase,
        messageId: z.string(),
        text: z.string(),
    }),
    o.object({ type: z.literal('message'), ...eventBase, message: messageShape(o) }),
    o.object({ type: z.literal('activity'), ...eventBase, activity: activityShape(o) }),
    o.object({ type: z.literal('credits'), ...eventBase, credits: z.number().nonnegative() }),
];
/** 画面に出すイベント（§3.5）。SSE の data と、`agent` channel の Broadcast の payload */
export const agentRunEvent = contract((o) => z.discriminatedUnion('type', [...eventOptions(o)]));
/** 同期の SSE のフレーム。イベントに加え、終わりに `result`（`wait` を過ぎたら `running`）、失敗したら `error` */
export const agentRunStreamFrame = contract((o) => z.discriminatedUnion('type', [
    ...eventOptions(o),
    o.object({ type: z.literal('result'), result: agentRunResult.in(o) }),
    o.object({ type: z.literal('error'), code: sdkErrorCode.in(o), message: z.string() }),
]));
/**
 * 今の状態（`get`。§3.3）。購読を始めたとき・再接続・前面復帰に 1 回読み、`seq` より後の Broadcast を重ねる。
 * `messages` はこの run の確定したメッセージ、`draft` は生成途中の文字、`activities` は動いている作業
 */
export const agentRun = contract((o) => o.object({
    runId: z.uuid(),
    agent: z.string(),
    session: z.string(),
    status: o.enum(AGENT_RUN_STATUSES),
    /** completed のときの最後の回答 */
    output: z.string().nullable(),
    json: z.unknown().optional(),
    /** 実際に使ったモデル（最後のモデル呼び出し） */
    model: z.string().nullable(),
    /** その時点で精算済みの合計（後から確定した分で増えうる。tasks/0578 判断 14） */
    credits: z.number().nonnegative(),
    error: errorShape(o).nullable(),
    messages: z.array(messageShape(o)),
    draft: o.object({ messageId: z.string(), text: z.string() }).nullable(),
    activities: z.array(activityShape(o)),
    /** この状態に含まれる最後のイベントの seq（無ければ -1） */
    seq: z.number().int().min(-1),
    createdAt: z.string(),
    startedAt: z.string().nullable(),
    finishedAt: z.string().nullable(),
}));
/** `deleteSession`（ミニアプリが自分のデータを消すときに会話も消す。§5.1） */
export const agentSessionDeleted = contract((o) => o.object({ session: z.string(), deleted: z.boolean() }));
/**
 * `onFinish` で jobs に届くジョブの `payload`（Platform が登録する）。出力は載せない（`forJob(job).agent.get(runId)` で読む）
 */
export const agentRunFinished = contract((o) => o.invariant(o.object({ runId: z.uuid(), status: o.enum(AGENT_RUN_STATUSES) }), (value, ctx) => {
    if (!AGENT_RUN_FINAL_STATUSES.includes(value.status))
        ctx.addIssue({ code: 'custom', path: ['status'], message: 'run is not finished' });
}));
// ---------- Realtime の agent channel（§3.3。channel 名とイベント名は realtime.ts） ----------
/** Broadcast の payload の大きさ（JSON の UTF-8。`REALTIME_LIMITS.broadcastBytes` と比べる） */
export function agentBroadcastBytes(event) {
    return new TextEncoder().encode(JSON.stringify(event)).byteLength;
}
/**
 * 生成途中の文字を Broadcast の上限に収まるイベントに分ける。`seq` は渡した値から続け番号（呼び出し側は
 * 返った数だけ進める）。サロゲートペアは割らない
 */
export function splitAgentDelta(delta, maxBytes = REALTIME_LIMITS.broadcastBytes) {
    const eventOf = (seq, text) => ({
        type: 'text.delta',
        runId: delta.runId,
        seq,
        messageId: delta.messageId,
        text,
    });
    const whole = eventOf(delta.seq, delta.text);
    if (agentBroadcastBytes(whole) <= maxBytes)
        return [whole];
    // seq の桁が増えても収まるよう、最後の seq で枠を測る
    const overhead = agentBroadcastBytes(eventOf(delta.seq + delta.text.length, ''));
    const encoder = new TextEncoder();
    const parts = [];
    let current = '';
    let used = overhead;
    for (const char of delta.text) {
        const cost = encoder.encode(JSON.stringify(char)).byteLength - 2;
        if (used + cost > maxBytes && current !== '') {
            parts.push(current);
            current = '';
            used = overhead;
        }
        current += char;
        used += cost;
    }
    if (current !== '')
        parts.push(current);
    return parts.map((text, i) => eventOf(delta.seq + i, text));
}
// ---------- 予約の識別子 ----------
/** モデル呼び出し・道具の呼び出しで DO が Gateway に添える `x-fdpocket-run`（サービスバインディングからだけ受ける。§2） */
export const AGENT_RUN_CONTEXT_PREFIX = 'agent:';
export function agentRunContext(runId) {
    return `${AGENT_RUN_CONTEXT_PREFIX}${runId}`;
}
/** `agent:<runId>` の runId（形が違えば null） */
export function agentRunIdOfContext(value) {
    if (!value.startsWith(AGENT_RUN_CONTEXT_PREFIX))
        return null;
    const runId = value.slice(AGENT_RUN_CONTEXT_PREFIX.length);
    return z.uuid().safeParse(runId).success ? runId : null;
}
/** onFinish のジョブの冪等キー（`python-finish:` と同じ作り。tasks/0578 判断 2） */
export function agentFinishIdempotencyKey(runId) {
    return `agent-finish:${runId}`;
}
