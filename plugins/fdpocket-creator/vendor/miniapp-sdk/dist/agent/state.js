import { AGENT_RUN_FINAL_STATUSES, } from '@workspace/project-protocol';
export function initialAgentRunState(runId) {
    return {
        runId,
        status: null,
        messages: [],
        draft: null,
        activities: [],
        credits: 0,
        error: null,
        seq: -1,
    };
}
const isFinal = (status) => status !== null && AGENT_RUN_FINAL_STATUSES.includes(status);
/** run が終わったとき、動いたままの作業をどの状態で閉じるか */
function closedState(status) {
    if (status === 'completed')
        return 'succeeded';
    if (status === 'cancelled')
        return 'cancelled';
    return 'failed';
}
/** run の終わり: 動いたままの作業を閉じ、下書きを捨てる（DO の snapshot と同じ形にそろえる） */
function finish(state) {
    if (!isFinal(state.status))
        return state;
    const closed = closedState(state.status);
    return {
        ...state,
        draft: null,
        activities: state.activities.map((activity) => activity.state === 'running' ? { ...activity, state: closed } : activity),
    };
}
function upsertActivity(activities, next) {
    const index = activities.findIndex((activity) => activity.id === next.id);
    if (index < 0)
        return [...activities, next];
    const current = activities[index];
    // 終わった作業を、遅れて届いた running で戻さない
    if (current.state !== 'running' && next.state === 'running')
        return activities;
    return activities.map((activity, i) => (i === index ? next : activity));
}
/**
 * イベントを 1 つ取り込む（純関数）。
 * - 前の `seq` のイベントは捨てる。同じ `seq` は冪等に重ねる（SSE の最初の今の状態は同じ seq で届き、
 *   snapshot の `seq` と同じ Broadcast は snapshot に含まれている）
 * - 確定した assistant のメッセージが来たら下書きを捨てる（`seq` の欠けで取りこぼした文字も確定で埋まる）
 * - 知らない種類のイベント・別の run のイベントは無視する
 */
export function reduceAgentEvent(state, event) {
    if (state.runId !== null && event.runId !== state.runId)
        return state;
    if (event.seq < state.seq)
        return state;
    const replay = event.seq === state.seq;
    const base = { ...state, runId: event.runId, seq: Math.max(state.seq, event.seq) };
    switch (event.type) {
        case 'status': {
            if (isFinal(state.status))
                return state;
            return finish({ ...base, status: event.status, error: event.error });
        }
        case 'text.delta': {
            if (isFinal(state.status))
                return state;
            const draft = state.draft;
            if (draft?.messageId === event.messageId) {
                if (replay)
                    return state;
                return { ...base, draft: { messageId: draft.messageId, text: draft.text + event.text } };
            }
            return { ...base, draft: { messageId: event.messageId, text: event.text } };
        }
        case 'message': {
            if (state.messages.some((message) => message.id === event.message.id))
                return state;
            return {
                ...base,
                messages: [...state.messages, event.message],
                ...(event.message.role === 'assistant' ? { draft: null } : {}),
            };
        }
        case 'activity': {
            const activities = upsertActivity(state.activities, event.activity);
            return finish({ ...base, activities });
        }
        case 'credits':
            return { ...base, credits: event.credits };
        default:
            return state;
    }
}
/**
 * `get(runId)` の今の状態で置き換える（watch の購読開始・再接続）。今より前の snapshot では戻さない。
 * 表示中の終わった作業（snapshot に無いもの）は `keepFinishedMs` が過ぎるまで残す
 */
export function applyAgentRunSnapshot(state, run) {
    if (state.runId !== null && run.runId !== state.runId)
        return state;
    if (run.seq < state.seq)
        return state;
    const ids = new Set(run.activities.map((activity) => activity.id));
    const kept = state.activities.filter((activity) => activity.state !== 'running' && !ids.has(activity.id));
    return finish({
        runId: run.runId,
        status: run.status,
        messages: run.messages,
        draft: run.draft,
        activities: [...kept, ...run.activities],
        credits: run.credits,
        error: run.error,
        seq: run.seq,
    });
}
/** 終わった作業を表示から消す（view が `keepFinishedMs` の後に呼ぶ） */
export function dismissAgentActivity(state, id) {
    const activities = state.activities.filter((activity) => activity.id !== id || activity.state === 'running');
    return activities.length === state.activities.length ? state : { ...state, activities };
}
