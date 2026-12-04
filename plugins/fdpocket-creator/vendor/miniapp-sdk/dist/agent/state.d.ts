import { type AgentRunStatus, type Open, type AgentRun as ProtocolAgentRun, type AgentRunEvent as ProtocolAgentRunEvent } from '@workspace/project-protocol';
/** 画面に出すイベント（project-agent.md §3.5）。SSE（同期）と Realtime の Broadcast（非同期）で同じ形 */
export type AgentEvent = Open<ProtocolAgentRunEvent>;
/** `get(runId)` の今の状態（確定したメッセージ・生成途中の文字・動いている作業・credits） */
export type AgentRun = Open<ProtocolAgentRun>;
export type AgentMessage = AgentRun['messages'][number];
/** 作業（ツール実行・Web 検索・考え中・モデル呼び出し）。エフェメラルな表示に使う */
export type AgentActivity = AgentRun['activities'][number];
/**
 * 画面が描く状態（§3.5）。同期（SSE）・非同期（Realtime）・再接続の snapshot のどれから組んでも同じになる。
 * - `status`: まだ何も届いていなければ null
 * - `activities`: 動いている作業と、終わって間もない作業（消すのは view の `keepFinishedMs`）
 * - `seq`: 取り込んだ最後のイベントの通し番号（無ければ -1）
 */
export interface AgentRunState {
    runId: string | null;
    status: Open<AgentRunStatus> | null;
    messages: AgentMessage[];
    draft: {
        messageId: string;
        text: string;
    } | null;
    activities: AgentActivity[];
    credits: number;
    error: {
        code: string;
        message: string | null;
    } | null;
    seq: number;
}
export declare function initialAgentRunState(runId: string | null): AgentRunState;
/**
 * イベントを 1 つ取り込む（純関数）。
 * - 前の `seq` のイベントは捨てる。同じ `seq` は冪等に重ねる（SSE の最初の今の状態は同じ seq で届き、
 *   snapshot の `seq` と同じ Broadcast は snapshot に含まれている）
 * - 確定した assistant のメッセージが来たら下書きを捨てる（`seq` の欠けで取りこぼした文字も確定で埋まる）
 * - 知らない種類のイベント・別の run のイベントは無視する
 */
export declare function reduceAgentEvent(state: AgentRunState, event: AgentEvent): AgentRunState;
/**
 * `get(runId)` の今の状態で置き換える（watch の購読開始・再接続）。今より前の snapshot では戻さない。
 * 表示中の終わった作業（snapshot に無いもの）は `keepFinishedMs` が過ぎるまで残す
 */
export declare function applyAgentRunSnapshot(state: AgentRunState, run: AgentRun): AgentRunState;
/** 終わった作業を表示から消す（view が `keepFinishedMs` の後に呼ぶ） */
export declare function dismissAgentActivity(state: AgentRunState, id: string): AgentRunState;
