import type { PendingIntent } from './intent.ts';
import type { NormalizedProjectManifest, WorkerAppKind } from './manifest.ts';
export declare const SESSION_LIVE_METADATA_MAX_BYTES: number;
export declare const SESSION_LIVE_WORKER_MAX_BYTES: number;
export declare const SESSION_LIVE_SOURCE_MAX_BYTES: number;
export declare const SESSION_LIVE_SOURCE_MAX_FILES = 2000;
export interface SessionSyncContext {
    revision: string | null;
    schemaSql: string;
    /** The current session DB initialization, or null while it is being recreated. */
    initializationId?: string | null;
}
export interface SessionSourceDescriptor {
    hash: string;
    sizeBytes: number;
}
export interface SessionSchemaPayload {
    baseRevision: string | null;
    destructiveWithoutIntent: boolean;
    deltaSql: string;
    desiredSql: string;
    migrations: {
        name: string;
        sql: string;
    }[];
    source?: SessionSourceDescriptor;
    hash: string;
    manifest: NormalizedProjectManifest;
    contract: number;
    zmodelHash: string;
    generatedSql: string;
    dataSql: string;
    intent: PendingIntent | null;
    schemaJson: string;
}
export interface SessionWorkerPayload {
    hash: string;
    bundleHash: string;
    appSlug: string;
    kind: WorkerAppKind;
    sizeBytes: number;
    manifest: NormalizedProjectManifest;
}
export interface SessionPythonPayload {
    hash: string;
    sourceHash: string;
    sizeBytes: number;
    appSlug: string;
    manifest: NormalizedProjectManifest;
}
export interface SessionSamplePayload {
    hash: string;
    baseRevision: string;
    /** Tells one request from the next; the declaration itself is evaluated in the Sandbox. */
    sourceHash: string;
    /** Only from `kit dev --connect`: the live tree is on this machine, so it is uploaded. */
    source?: SessionSourceDescriptor;
    manifest: NormalizedProjectManifest;
}
export interface SessionSyncJob {
    id: string;
    status: 'uploading' | 'pending' | 'running' | 'done' | 'failed' | 'replan';
    uploadUrl?: string;
    errorCode?: string | null;
}
export type SessionLiveNotification = {
    kind: 'schema';
    payload: SessionSchemaPayload;
} | {
    kind: 'sample';
    payload: SessionSamplePayload;
} | {
    kind: 'worker';
    payload: SessionWorkerPayload;
} | {
    kind: 'python';
    payload: SessionPythonPayload;
};
