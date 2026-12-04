import { AGENT_REALTIME_CHANNEL, AGENT_RUN_FINAL_STATUSES, AGENT_SESSION_PATTERN, agentRun, agentRunAccepted, agentRunEvent, agentRunRequestSchema, agentRunStreamFrame, agentSessionDeleted, } from '@workspace/project-protocol';
import { SdkError } from "../errors.js";
import { gatewayBase } from "../transport.js";
import { applyAgentRunSnapshot, dismissAgentActivity, initialAgentRunState, reduceAgentEvent, } from "./state.js";
/** 終わった作業を表示に残す時間の既定（設計 §3.5） */
export const AGENT_KEEP_FINISHED_MS = 4_000;
const RUN_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** view の中身: 状態・購読者・終わった作業を消すタイマー */
function createStore(runId, keepFinishedMs = AGENT_KEEP_FINISHED_MS) {
    let state = initialAgentRunState(runId);
    const listeners = new Set();
    const timers = new Map();
    function set(next) {
        if (next === state)
            return;
        state = next;
        if (Number.isFinite(keepFinishedMs)) {
            for (const activity of state.activities) {
                if (activity.state === 'running' || timers.has(activity.id))
                    continue;
                timers.set(activity.id, setTimeout(() => {
                    timers.delete(activity.id);
                    set(dismissAgentActivity(state, activity.id));
                }, keepFinishedMs));
            }
        }
        for (const listener of [...listeners])
            listener(state);
    }
    return {
        get state() {
            return state;
        },
        event: (event) => set(reduceAgentEvent(state, event)),
        snapshot: (run) => set(applyAgentRunSnapshot(state, run)),
        view(close) {
            return {
                getState: () => state,
                subscribe(listener) {
                    listeners.add(listener);
                    return () => listeners.delete(listener);
                },
                close,
            };
        },
    };
}
const isFinal = (status) => status !== null && AGENT_RUN_FINAL_STATUSES.includes(status);
export function createAgent(transport, gateway, realtime) {
    const runPath = (runId) => {
        if (!RUN_ID.test(runId))
            throw new SdkError('VALIDATION_FAILED', 'invalid agent run id');
        return `/v1/agents/runs/${runId}`;
    };
    const readRun = async (path, method = 'GET') => parse(agentRun.wire, await transport.send(path, { method }));
    const get = async (runId) => readRun(runPath(runId));
    function request(input) {
        const parsed = agentRunRequestSchema.safeParse(input);
        if (!parsed.success)
            throw new SdkError('VALIDATION_FAILED', 'invalid agent request');
        return parsed.data;
    }
    async function stream(fields, onEvent, signal, store) {
        const body = request(fields);
        let response;
        try {
            response = await transport.fetch(`${gatewayBase(gateway)}/v1/agents/runs?stream=1`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(body),
                ...(signal ? { signal } : {}),
            });
        }
        catch (error) {
            // 止めたのは App。transport が届かない扱いにしたものを、止めた理由に戻す
            if (signal?.aborted)
                throw signal.reason;
            throw error;
        }
        const result = await readFrames(response, signal, (event) => {
            store.event(event);
            onEvent?.(event);
        });
        if (result)
            return result;
        // 結果の前に切れた（ランタイム更新など）。run は続いているので、今の状態を 1 回読んで結果にする
        const runId = store.state.runId;
        if (!runId)
            throw new SdkError('GATEWAY_UNAVAILABLE', 'agent stream ended without a run', {
                retryable: true,
            });
        const run = await get(runId);
        store.snapshot(run);
        return resultOf(run);
    }
    return {
        run({ onEvent, signal, keepFinishedMs, ...fields }) {
            const store = createStore(null, keepFinishedMs);
            const pending = stream(fields, onEvent, signal, store);
            return Object.assign(pending, { view: store.view(() => { }) });
        },
        async start(input) {
            const body = request(input);
            return parse(agentRunAccepted.wire, await transport.send('/v1/agents/runs', { method: 'POST', body }));
        },
        get,
        async cancel(runId) {
            return readRun(`${runPath(runId)}/cancel`, 'POST');
        },
        async deleteSession(session) {
            if (!AGENT_SESSION_PATTERN.test(session))
                throw new SdkError('VALIDATION_FAILED', 'invalid agent session');
            return parse(agentSessionDeleted.wire, await transport.send(`/v1/agents/sessions/${encodeURIComponent(session)}/delete`, {
                method: 'POST',
            }));
        },
        watch(runId, options = {}) {
            const path = runPath(runId);
            if (!realtime)
                throw new SdkError('HOST_UNAVAILABLE', 'agent.watch needs the browser realtime client');
            const store = createStore(runId, options.keepFinishedMs);
            let closed = false;
            /** 今の状態を読んでいる間に届いた Broadcast（snapshot の後に重ねる） */
            let buffer = null;
            let generation = 0;
            const close = () => {
                if (closed)
                    return;
                closed = true;
                channel.unsubscribe().catch((error) => {
                    console.error('agent watch unsubscribe failed', error);
                });
            };
            const closeIfFinished = () => {
                if (isFinal(store.state.status))
                    close();
            };
            function resync() {
                const current = ++generation;
                buffer = [];
                readRun(path).then((run) => {
                    if (closed || current !== generation)
                        return;
                    const pending = buffer ?? [];
                    buffer = null;
                    store.snapshot(run);
                    for (const event of pending)
                        store.event(event);
                    closeIfFinished();
                }, (cause) => {
                    if (closed || current !== generation)
                        return;
                    const pending = buffer ?? [];
                    buffer = null;
                    for (const event of pending)
                        store.event(event);
                    const error = cause instanceof SdkError
                        ? cause
                        : new SdkError('GATEWAY_UNAVAILABLE', 'agent run could not be read', {
                            retryable: true,
                            cause,
                        });
                    console.error('agent watch could not read the run', { runId, code: error.code });
                    options.onError?.(error);
                    // 再接続で読み直せる失敗は購読を保つ。権限・見つからないなどは閉じる
                    if (!error.retryable)
                        close();
                });
            }
            const channel = realtime
                .channel(AGENT_REALTIME_CHANNEL, { key: runId })
                .on('broadcast', { event: '*' }, ({ payload }) => {
                if (closed)
                    return;
                const parsed = agentRunEvent.wire.safeParse(payload);
                if (!parsed.success) {
                    // 後から足された種類のイベントは読み飛ばす（読む側は寛容。contract-compatibility.md §2）
                    console.warn('agent watch skipped an unknown event');
                    return;
                }
                const event = parsed.data;
                if (buffer)
                    buffer.push(event);
                else
                    store.event(event);
                options.onEvent?.(event);
                if (!buffer)
                    closeIfFinished();
            })
                .subscribe((status) => {
                // 購読開始・再接続（RESYNC_REQUIRED の後の張り直し・前面復帰での再接続）のたびに 1 回だけ読む
                if (status === 'SUBSCRIBED' && !closed)
                    resync();
            });
            return store.view(close);
        },
    };
}
/** 終わった run（または途中の run）の結果（§3.2）。Gateway の SSE の `result` と同じ形 */
function resultOf(run) {
    if (!isFinal(run.status))
        return { status: 'running', runId: run.runId };
    if (run.status === 'completed') {
        if (run.output === null || run.model === null)
            throw new SdkError('GATEWAY_UNAVAILABLE', 'completed agent run has no output', {
                retryable: true,
            });
        return {
            status: 'completed',
            runId: run.runId,
            output: run.output,
            ...(run.json === undefined ? {} : { json: run.json }),
            credits: run.credits,
            model: run.model,
        };
    }
    if (run.error === null)
        throw new SdkError('GATEWAY_UNAVAILABLE', 'finished agent run has no error', {
            retryable: true,
        });
    return {
        status: run.status,
        runId: run.runId,
        error: run.error,
        credits: run.credits,
    };
}
const KNOWN_FRAME_TYPES = new Set([
    'status',
    'text.delta',
    'message',
    'activity',
    'credits',
    'result',
    'error',
]);
/** Gateway の SSE を読む。`result` が来たら返し、`error` は SdkError。結果の前に終われば null */
async function readFrames(response, signal, onEvent) {
    const reader = response.body?.getReader();
    if (!reader)
        return null;
    const decoder = new TextDecoder();
    let buffer = '';
    const stop = () => {
        reader.cancel(signal?.reason).catch((error) => {
            console.error('agent stream cancel failed', error);
        });
    };
    signal?.addEventListener('abort', stop, { once: true });
    try {
        for (;;) {
            if (signal?.aborted)
                throw signal.reason;
            const { value, done } = await reader.read();
            if (signal?.aborted)
                throw signal.reason;
            if (done)
                return null;
            buffer += decoder.decode(value, { stream: true });
            let index = buffer.indexOf('\n\n');
            while (index >= 0) {
                const block = buffer.slice(0, index);
                buffer = buffer.slice(index + 2);
                index = buffer.indexOf('\n\n');
                const data = block
                    .split('\n')
                    .filter((line) => line.startsWith('data:'))
                    .map((line) => line.slice(5).trimStart())
                    .join('\n');
                if (!data)
                    continue;
                const raw = JSON.parse(data);
                const frame = agentRunStreamFrame.wire.safeParse(raw);
                if (!frame.success) {
                    if (isLaterFrameType(raw))
                        continue;
                    throw new SdkError('GATEWAY_UNAVAILABLE', 'unexpected agent event', { retryable: true });
                }
                if (frame.data.type === 'result')
                    return frame.data.result;
                if (frame.data.type === 'error')
                    throw new SdkError(frame.data.code, frame.data.message);
                onEvent(frame.data);
            }
        }
    }
    catch (error) {
        if (signal?.aborted)
            throw signal.reason;
        if (error instanceof SdkError)
            throw error;
        throw new SdkError('GATEWAY_UNAVAILABLE', 'agent stream was interrupted', {
            retryable: true,
            cause: error,
        });
    }
    finally {
        signal?.removeEventListener('abort', stop);
        reader.releaseLock();
    }
}
/** `type` を持つが、この SDK が知らない種類（壊れた既知のフレームとは区別する） */
function isLaterFrameType(raw) {
    if (typeof raw !== 'object' || raw === null || !('type' in raw))
        return false;
    return typeof raw.type === 'string' && !KNOWN_FRAME_TYPES.has(raw.type);
}
// zod は SDK の依存に無い（生成した Project で解決できない）ので、schema の形だけを受ける
function parse(schema, value) {
    const result = schema.safeParse(value);
    if (!result.success)
        throw new SdkError('GATEWAY_UNAVAILABLE', 'invalid agent response', { retryable: true });
    return result.data;
}
