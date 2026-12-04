import { z } from 'zod';
/**
 * Managed Agent（`client.agent`。docs/designs/app-platform/project-agent.md §3）の SDK と Gateway・AgentSession DO の契約。
 * Pi の型・イベントの形は出さない（§2）。イベントは SSE（同期）と Realtime の `agent` channel の Broadcast（非同期）で同じ形（§3.5）。
 */
export declare const AGENT_RUN_STATUSES: readonly ["accepted", "running", "completed", "failed", "cancelled", "expired"];
export type AgentRunStatus = (typeof AGENT_RUN_STATUSES)[number];
/** 終わった状態（これ以上変わらない） */
export declare const AGENT_RUN_FINAL_STATUSES: readonly AgentRunStatus[];
/** 同期の `run` が待つ時間（ms）。過ぎたら `status: 'running'` を返す（§3.2） */
export declare const AGENT_RUN_WAIT_DEFAULT_MS = 120000;
export declare const AGENT_RUN_WAIT_MAX_MS: number;
export declare function agentRunWaitMs(wait: number | undefined): number;
/** 会話（Pi のセッション）の ID。ミニアプリが決めてよい（省略で Platform が作る） */
export declare const AGENT_SESSION_PATTERN: RegExp;
export declare const agentRunRequestSchema: z.ZodObject<{
    agent: z.ZodString;
    input: z.ZodString;
    session: z.ZodOptional<z.ZodString>;
    idempotencyKey: z.ZodOptional<z.ZodString>;
    wait: z.ZodOptional<z.ZodNumber>;
    onFinish: z.ZodOptional<z.ZodObject<{
        app: z.ZodString;
        handler: z.ZodString;
    }, z.core.$strict>>;
}, z.core.$strict>;
export type AgentRunRequest = z.infer<typeof agentRunRequestSchema>;
/** 受付（`start` の応答。`accepted` が確定してから返る） */
export declare const agentRunAccepted: import("./contract.ts").Contract<z.ZodObject<{
    runId: z.ZodUUID;
    session: z.ZodString;
    status: z.ZodEnum<{
        running: "running";
        failed: "failed";
        cancelled: "cancelled";
        accepted: "accepted";
        completed: "completed";
        expired: "expired";
    }>;
}, z.core.$strip>>;
export type AgentRunAccepted = z.output<typeof agentRunAccepted.exact>;
/**
 * 同期の `run` の結果（§3.2）。`running` は `wait` を過ぎた（以後は `watch` / `get` で受ける）。
 * 判別子 `status` は閉じた値（`type` と同じ扱い。状態を足すときは契約番号を上げる）
 */
export declare const agentRunResult: import("./contract.ts").Contract<z.ZodDiscriminatedUnion<[z.ZodObject<{
    status: z.ZodLiteral<"completed">;
    runId: z.ZodUUID;
    output: z.ZodString;
    json: z.ZodOptional<z.ZodUnknown>;
    credits: z.ZodNumber;
    model: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
    status: z.ZodEnum<{
        failed: "failed";
        cancelled: "cancelled";
        expired: "expired";
    }>;
    runId: z.ZodUUID;
    error: z.ZodObject<{
        code: z.ZodString;
        message: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>;
    credits: z.ZodNumber;
}, z.core.$strip>, z.ZodObject<{
    status: z.ZodLiteral<"running">;
    runId: z.ZodUUID;
}, z.core.$strip>], "status">>;
export type AgentRunResult = z.output<typeof agentRunResult.exact>;
export declare const AGENT_MESSAGE_ROLES: readonly ["user", "assistant"];
export declare const AGENT_ACTIVITY_KINDS: readonly ["tool", "web_search", "thinking", "model"];
export declare const AGENT_ACTIVITY_STATES: readonly ["running", "succeeded", "failed", "cancelled"];
/** 作業の入力・結果の要約（Platform が作る。全文は UI に流さない。§3.5） */
export declare const AGENT_ACTIVITY_SUMMARY_MAX_CHARS = 200;
/** 画面に出すイベント（§3.5）。SSE の data と、`agent` channel の Broadcast の payload */
export declare const agentRunEvent: import("./contract.ts").Contract<z.ZodDiscriminatedUnion<[z.ZodObject<{
    status: z.ZodEnum<{
        running: "running";
        failed: "failed";
        cancelled: "cancelled";
        accepted: "accepted";
        completed: "completed";
        expired: "expired";
    }>;
    error: z.ZodNullable<z.ZodObject<{
        code: z.ZodString;
        message: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
    runId: z.ZodUUID;
    seq: z.ZodNumber;
    type: z.ZodLiteral<"status">;
}, z.core.$strip>, z.ZodObject<{
    messageId: z.ZodString;
    text: z.ZodString;
    runId: z.ZodUUID;
    seq: z.ZodNumber;
    type: z.ZodLiteral<"text.delta">;
}, z.core.$strip>, z.ZodObject<{
    message: z.ZodObject<{
        id: z.ZodString;
        role: z.ZodEnum<{
            user: "user";
            assistant: "assistant";
        }>;
        text: z.ZodString;
    }, z.core.$strip>;
    runId: z.ZodUUID;
    seq: z.ZodNumber;
    type: z.ZodLiteral<"message">;
}, z.core.$strip>, z.ZodObject<{
    activity: z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodEnum<{
            tool: "tool";
            web_search: "web_search";
            thinking: "thinking";
            model: "model";
        }>;
        name: z.ZodString;
        title: z.ZodString;
        state: z.ZodEnum<{
            running: "running";
            succeeded: "succeeded";
            failed: "failed";
            cancelled: "cancelled";
        }>;
        detail: z.ZodNullable<z.ZodString>;
        result: z.ZodNullable<z.ZodString>;
        startedAt: z.ZodString;
        endedAt: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>;
    runId: z.ZodUUID;
    seq: z.ZodNumber;
    type: z.ZodLiteral<"activity">;
}, z.core.$strip>, z.ZodObject<{
    credits: z.ZodNumber;
    runId: z.ZodUUID;
    seq: z.ZodNumber;
    type: z.ZodLiteral<"credits">;
}, z.core.$strip>], "type">>;
export type AgentRunEvent = z.output<typeof agentRunEvent.exact>;
export type AgentRunEventType = AgentRunEvent['type'];
/** 同期の SSE のフレーム。イベントに加え、終わりに `result`（`wait` を過ぎたら `running`）、失敗したら `error` */
export declare const agentRunStreamFrame: import("./contract.ts").Contract<z.ZodDiscriminatedUnion<[z.ZodObject<{
    status: z.ZodEnum<{
        running: "running";
        failed: "failed";
        cancelled: "cancelled";
        accepted: "accepted";
        completed: "completed";
        expired: "expired";
    }>;
    error: z.ZodNullable<z.ZodObject<{
        code: z.ZodString;
        message: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
    runId: z.ZodUUID;
    seq: z.ZodNumber;
    type: z.ZodLiteral<"status">;
}, z.core.$strip>, z.ZodObject<{
    messageId: z.ZodString;
    text: z.ZodString;
    runId: z.ZodUUID;
    seq: z.ZodNumber;
    type: z.ZodLiteral<"text.delta">;
}, z.core.$strip>, z.ZodObject<{
    message: z.ZodObject<{
        id: z.ZodString;
        role: z.ZodEnum<{
            user: "user";
            assistant: "assistant";
        }>;
        text: z.ZodString;
    }, z.core.$strip>;
    runId: z.ZodUUID;
    seq: z.ZodNumber;
    type: z.ZodLiteral<"message">;
}, z.core.$strip>, z.ZodObject<{
    activity: z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodEnum<{
            tool: "tool";
            web_search: "web_search";
            thinking: "thinking";
            model: "model";
        }>;
        name: z.ZodString;
        title: z.ZodString;
        state: z.ZodEnum<{
            running: "running";
            succeeded: "succeeded";
            failed: "failed";
            cancelled: "cancelled";
        }>;
        detail: z.ZodNullable<z.ZodString>;
        result: z.ZodNullable<z.ZodString>;
        startedAt: z.ZodString;
        endedAt: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>;
    runId: z.ZodUUID;
    seq: z.ZodNumber;
    type: z.ZodLiteral<"activity">;
}, z.core.$strip>, z.ZodObject<{
    credits: z.ZodNumber;
    runId: z.ZodUUID;
    seq: z.ZodNumber;
    type: z.ZodLiteral<"credits">;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"result">;
    result: z.ZodDiscriminatedUnion<[z.ZodObject<{
        status: z.ZodLiteral<"completed">;
        runId: z.ZodUUID;
        output: z.ZodString;
        json: z.ZodOptional<z.ZodUnknown>;
        credits: z.ZodNumber;
        model: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
        status: z.ZodEnum<{
            failed: "failed";
            cancelled: "cancelled";
            expired: "expired";
        }>;
        runId: z.ZodUUID;
        error: z.ZodObject<{
            code: z.ZodString;
            message: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>;
        credits: z.ZodNumber;
    }, z.core.$strip>, z.ZodObject<{
        status: z.ZodLiteral<"running">;
        runId: z.ZodUUID;
    }, z.core.$strip>], "status">;
}, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"error">;
    code: z.ZodEnum<{
        UNAUTHENTICATED: "UNAUTHENTICATED";
        SESSION_EXPIRED: "SESSION_EXPIRED";
        TOKEN_SCOPE_MISMATCH: "TOKEN_SCOPE_MISMATCH";
        FORBIDDEN: "FORBIDDEN";
        NOT_FOUND: "NOT_FOUND";
        VALIDATION_FAILED: "VALIDATION_FAILED";
        POST_WRITE_READ_DENIED: "POST_WRITE_READ_DENIED";
        CONFLICT: "CONFLICT";
        RATE_LIMITED: "RATE_LIMITED";
        QUOTA_EXCEEDED: "QUOTA_EXCEEDED";
        PAYLOAD_TOO_LARGE: "PAYLOAD_TOO_LARGE";
        CONSENT_REQUIRED: "CONSENT_REQUIRED";
        GATEWAY_UNAVAILABLE: "GATEWAY_UNAVAILABLE";
        HOST_UNAVAILABLE: "HOST_UNAVAILABLE";
        REALTIME_DISABLED: "REALTIME_DISABLED";
        REALTIME_CAPACITY: "REALTIME_CAPACITY";
        RESYNC_REQUIRED: "RESYNC_REQUIRED";
        CONTRACT_UNSUPPORTED: "CONTRACT_UNSUPPORTED";
    }>;
    message: z.ZodString;
}, z.core.$strip>], "type">>;
export type AgentRunStreamFrame = z.output<typeof agentRunStreamFrame.exact>;
/**
 * 今の状態（`get`。§3.3）。購読を始めたとき・再接続・前面復帰に 1 回読み、`seq` より後の Broadcast を重ねる。
 * `messages` はこの run の確定したメッセージ、`draft` は生成途中の文字、`activities` は動いている作業
 */
export declare const agentRun: import("./contract.ts").Contract<z.ZodObject<{
    runId: z.ZodUUID;
    agent: z.ZodString;
    session: z.ZodString;
    status: z.ZodEnum<{
        running: "running";
        failed: "failed";
        cancelled: "cancelled";
        accepted: "accepted";
        completed: "completed";
        expired: "expired";
    }>;
    output: z.ZodNullable<z.ZodString>;
    json: z.ZodOptional<z.ZodUnknown>;
    model: z.ZodNullable<z.ZodString>;
    credits: z.ZodNumber;
    error: z.ZodNullable<z.ZodObject<{
        code: z.ZodString;
        message: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
    messages: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        role: z.ZodEnum<{
            user: "user";
            assistant: "assistant";
        }>;
        text: z.ZodString;
    }, z.core.$strip>>;
    draft: z.ZodNullable<z.ZodObject<{
        messageId: z.ZodString;
        text: z.ZodString;
    }, z.core.$strip>>;
    activities: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodEnum<{
            tool: "tool";
            web_search: "web_search";
            thinking: "thinking";
            model: "model";
        }>;
        name: z.ZodString;
        title: z.ZodString;
        state: z.ZodEnum<{
            running: "running";
            succeeded: "succeeded";
            failed: "failed";
            cancelled: "cancelled";
        }>;
        detail: z.ZodNullable<z.ZodString>;
        result: z.ZodNullable<z.ZodString>;
        startedAt: z.ZodString;
        endedAt: z.ZodNullable<z.ZodString>;
    }, z.core.$strip>>;
    seq: z.ZodNumber;
    createdAt: z.ZodString;
    startedAt: z.ZodNullable<z.ZodString>;
    finishedAt: z.ZodNullable<z.ZodString>;
}, z.core.$strip>>;
export type AgentRun = z.output<typeof agentRun.exact>;
/** `deleteSession`（ミニアプリが自分のデータを消すときに会話も消す。§5.1） */
export declare const agentSessionDeleted: import("./contract.ts").Contract<z.ZodObject<{
    session: z.ZodString;
    deleted: z.ZodBoolean;
}, z.core.$strip>>;
export type AgentSessionDeleted = z.output<typeof agentSessionDeleted.exact>;
/**
 * `onFinish` で jobs に届くジョブの `payload`（Platform が登録する）。出力は載せない（`forJob(job).agent.get(runId)` で読む）
 */
export declare const agentRunFinished: import("./contract.ts").Contract<z.ZodObject<{
    runId: z.ZodUUID;
    status: z.ZodEnum<{
        running: "running";
        failed: "failed";
        cancelled: "cancelled";
        accepted: "accepted";
        completed: "completed";
        expired: "expired";
    }>;
}, z.core.$strip>>;
export type AgentRunFinished = z.output<typeof agentRunFinished.exact>;
/** Broadcast の payload の大きさ（JSON の UTF-8。`REALTIME_LIMITS.broadcastBytes` と比べる） */
export declare function agentBroadcastBytes(event: AgentRunEvent): number;
/**
 * 生成途中の文字を Broadcast の上限に収まるイベントに分ける。`seq` は渡した値から続け番号（呼び出し側は
 * 返った数だけ進める）。サロゲートペアは割らない
 */
export declare function splitAgentDelta(delta: {
    runId: string;
    seq: number;
    messageId: string;
    text: string;
}, maxBytes?: number): Extract<AgentRunEvent, {
    type: 'text.delta';
}>[];
/** モデル呼び出し・道具の呼び出しで DO が Gateway に添える `x-fdpocket-run`（サービスバインディングからだけ受ける。§2） */
export declare const AGENT_RUN_CONTEXT_PREFIX = "agent:";
export declare function agentRunContext(runId: string): string;
/** `agent:<runId>` の runId（形が違えば null） */
export declare function agentRunIdOfContext(value: string): string | null;
/** onFinish のジョブの冪等キー（`python-finish:` と同じ作り。tasks/0578 判断 2） */
export declare function agentFinishIdempotencyKey(runId: string): string;
