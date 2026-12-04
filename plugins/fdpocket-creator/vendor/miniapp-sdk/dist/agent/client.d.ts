import { type AgentRunAccepted, type AgentRunRequest, type AgentRunResult, type AgentSessionDeleted, type Open } from '@workspace/project-protocol';
import { SdkError } from '../errors.ts';
import type { Realtime } from '../realtime/client.ts';
import { type GatewayUrl, type Transport } from '../transport.ts';
import { type AgentEvent, type AgentRun, type AgentRunState } from './state.ts';
export type { AgentRunResult } from '@workspace/project-protocol';
/** 終わった作業を表示に残す時間の既定（設計 §3.5） */
export declare const AGENT_KEEP_FINISHED_MS = 4000;
/** 状態をまとめて持つ（同期・非同期で同じ）。UI の部品は持たない（表示は各ミニアプリが作る） */
export interface AgentRunView {
    /** 今の状態 */
    getState(): AgentRunState;
    /** 変わるたびに呼ぶ（呼んだ時点の状態は渡さない。最初は `getState()` を読む）。戻り値で購読をやめる */
    subscribe(listener: (state: AgentRunState) => void): () => void;
    /** 受け取りをやめる（watch は Realtime の購読を閉じる。run は止めない。止めるのは `cancel`） */
    close(): void;
}
interface ViewOptions {
    /** 終わった作業を `activities` に残す時間（ms。既定 4 秒） */
    keepFinishedMs?: number;
}
export interface AgentRunInput extends Omit<AgentRunRequest, 'onFinish'>, ViewOptions {
    /** 生のイベント（独自の表示を作る App 向け。§3.5） */
    onEvent?: (event: AgentEvent) => void;
    /** 待つのをやめるだけ。run は止めない（止めるのは `cancel`） */
    signal?: AbortSignal;
}
export type AgentStartInput = Omit<AgentRunRequest, 'wait'>;
export interface AgentWatchOptions extends ViewOptions {
    /** Broadcast で届いた生のイベント（購読開始・再接続で読む今の状態は `view` に入る） */
    onEvent?: (event: AgentEvent) => void;
    /** 今の状態を読めなかった（再試行で直らない断りなら購読も閉じる） */
    onError?: (error: SdkError) => void;
}
/** `run` の返り値。待っている間の様子は `view`、終わり（または `wait` 超過の `running`）は await で受ける */
export type AgentRunPromise = Promise<AgentRunResult> & {
    readonly view: AgentRunView;
};
/**
 * Managed Agent（project-agent.md §3）。`project.yaml` の `agents` に宣言したエージェントを Platform で動かす。
 * 費用は始めた本人（画面）・その利用者（api の asUser）・ジョブの払う人（forJob）のクレジット。
 * 会話と結果の保存はミニアプリが決める（§5.1。同期は `run` の結果、非同期は onFinish で `get` した結果を自分の DB に）。
 */
export interface Agent {
    /**
     * 同期。待ちながら受け取る（Gateway の SSE）。`wait`（既定 120 秒・最大 15 分）を過ぎたら例外ではなく
     * `{ status: 'running', runId }` を返す（以後は `watch` / `get` / onFinish で受ける）。
     * `signal` で待つのをやめても run は続く
     */
    run(input: AgentRunInput): AgentRunPromise;
    /** 非同期。受付だけを受け取る。`onFinish` で終わったら jobs の App に `{ runId, status }` が届く */
    start(input: AgentStartInput): Promise<Open<AgentRunAccepted>>;
    /** 今の状態と、終わっていれば結果（1 回読む） */
    get(runId: string): Promise<AgentRun>;
    /**
     * 進み具合と終わりを受ける（Realtime の `agent` channel。App が `realtime` に何も書かなくてよい）。
     * 購読を始めたとき・再接続のたびに `get` を 1 回読み、その後は Broadcast を重ねる（ポーリングしない）。
     * 終わった状態を受けたら購読を閉じる。画面（ブラウザの client）だけ
     */
    watch(runId: string, options?: AgentWatchOptions): AgentRunView;
    /** 止める（使った分は引かれる） */
    cancel(runId: string): Promise<AgentRun>;
    /** 会話（`session`）を消す。ミニアプリが自分のデータを消すときに合わせて呼ぶ（§5.1） */
    deleteSession(session: string): Promise<Open<AgentSessionDeleted>>;
}
/** サーバー（api の asUser・jobs の forJob）で使える部分。watch は画面だけ */
export type ServerAgent = Omit<Agent, 'watch'>;
export declare function createAgent(transport: Transport, gateway: GatewayUrl, realtime: Realtime | null): Agent;
