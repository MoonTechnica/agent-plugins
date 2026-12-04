import '../zod-jitless.ts';
import { type NotificationSendRequest, type NotificationSendResponse } from '@workspace/project-protocol';
import type { SchemaDef } from '@zenstackhq/schema';
import { type ServerAgent } from '../agent/client.ts';
import { type Ai } from '../ai/client.ts';
import { type Connections } from '../connections/client.ts';
import type { DbClient } from '../db/types.ts';
import { type Python } from '../python/client.ts';
import { type Storage } from '../storage/client.ts';
import { createJobs } from './jobs.ts';
export interface PlatformBindings {
    readonly GATEWAY_URL: string;
    readonly PLATFORM_SERVICE_CREDENTIAL: string;
}
export interface ServerDataClient<S extends SchemaDef = SchemaDef> {
    readonly db: DbClient<S>;
    readonly storage: Storage;
    idempotent(key: string): {
        readonly db: DbClient<S>;
    };
}
export interface ServerClient<S extends SchemaDef = SchemaDef> extends ServerDataClient<S> {
    readonly jobs: ReturnType<typeof createJobs>;
    readonly notifications: {
        send(input: NotificationSendRequest): Promise<NotificationSendResponse>;
    };
    /** 利用者の Project token を渡す。受信した Request の Authorization も受け付ける。 */
    asUser(token: string | Request): ServerUserClient<S>;
    /**
     * jobs の App の queue / scheduled のイベントを渡す。今配送中の実行として AI を呼ぶ（tasks/0537）。
     * 払うのは、`asUser(...).jobs.schedule` で登録したジョブならその利用者、project.yaml の cron なら
     * Project の持ち主、python のタスクが `ctx.jobs` で登録したジョブならそのタスクの払う人。
     * 利用者の無い `jobs.schedule`（サーバーとしての登録）のジョブは AI を使えない。
     * DB と Storage は配送中の queue イベントを渡し、`jobs.data` を宣言している場合に利用できる。
     */
    forJob(event: JobRun): ServerDataClient<S> & {
        readonly storage: Storage & {
            /** Authenticated stream of a file readable during this delivery. */
            download(fileId: string, options?: {
                signal?: AbortSignal;
            }): Promise<Response>;
        };
        readonly ai: Pick<Ai, 'openai' | 'embed' | 'transcribe' | 'speak' | 'rerank'>;
        /** python の App のタスクを依頼する（払うのはこのジョブの払う人。python-backend.md §5） */
        readonly python: Python;
        /**
         * Managed Agent を始める・結果を読む（払うのはこのジョブの払う人。cron は Project の持ち主。
         * project-agent.md §3.3）。onFinish で届いたジョブは `agent.get(payload.runId)` で結果を読む
         */
        readonly agent: ServerAgent;
    };
}
/** queue のイベント（`id`）か scheduled のイベント（`id` と `cron`） */
export interface JobRun {
    readonly id: string;
    readonly cron?: string;
    /** Platform が queue に渡す実行中の配送の資格情報。ログやデータに保存しない。 */
    readonly leaseToken?: string;
}
export interface ServerUserClient<S extends SchemaDef = SchemaDef> extends ServerDataClient<S> {
    readonly connections: Pick<Connections, 'read'>;
    /**
     * その利用者としてミニアプリ内 AI を呼ぶ（その利用者のクレジットから引く。project-ai.md §2）。
     * App の `servicePermissions` に `ai.chat` が要る
     */
    readonly ai: Ai;
    /** その利用者として登録する（ジョブの中の AI はこの利用者のクレジットから引く。tasks/0537） */
    readonly jobs: ReturnType<typeof createJobs>;
    /**
     * その利用者として python の App のタスクを依頼する（その利用者のクレジットから引く。python-backend.md §5）。
     * App の `servicePermissions` に `python.run` が要る
     */
    readonly python: Python;
    /**
     * その利用者として Managed Agent を動かす（その利用者のクレジットから引く。project-agent.md §3.2）。
     * App の `servicePermissions` に `agent.run` が要る。api の応答時間に収まるよう `wait` を短くするか `start` を使う
     */
    readonly agent: ServerAgent;
}
/** Worker 専用。資格情報は Worker の binding に保ち、10 分の token だけを Gateway に送る。 */
export declare function createServerClient<S extends SchemaDef = SchemaDef>(options: {
    env: PlatformBindings;
    fetch?: typeof globalThis.fetch;
    now?: () => number;
}): ServerClient<S>;
export type { AgentRunFinished, JobCancelResponse, JobDelivery, JobScheduleRequest, JobScheduleResponse, PythonRun, PythonRunFinished, } from '@workspace/project-protocol';
/** onFinish で届いたジョブの payload を確かめる（python-backend.md §4.2・project-agent.md §3.3） */
export { agentRunFinished, pythonRunFinished } from '@workspace/project-protocol';
export type { AgentRunInput, AgentRunPromise, AgentRunResult, AgentRunView, AgentStartInput, ServerAgent, } from '../agent/client.ts';
export type { AgentActivity, AgentEvent, AgentMessage, AgentRun, AgentRunState, } from '../agent/state.ts';
export type { Ai, AiChatInput, OpenAiCompatible } from '../ai/client.ts';
export { SdkError } from '../errors.ts';
export type { Python, PythonRunHandle } from '../python/client.ts';
