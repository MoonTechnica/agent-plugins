import type { DeviceUploadListResult } from './device.ts';
/** 送り先と、トークンを取り直すための手がかり（中身はアプリと SDK で違う） */
export interface UploadScope {
    gatewayUrl: string;
}
/** これより古い送信待ちは諦める（device-background.md §5.1） */
export declare const UPLOAD_GIVE_UP_MS: number;
type UploadView = DeviceUploadListResult['uploads'][number];
/** 端末に記録する送信待ち 1 件 */
export interface UploadEntry<S extends UploadScope = UploadScope> {
    fileId: string;
    scope: S;
    bucket: string;
    name: string;
    contentType: string;
    sizeBytes: number;
    /** 控えてあるファイル（アプリはアプリの領域のパス、ブラウザは控えの鍵。再開のため） */
    localUri: string;
    source: UploadView['source'];
    status: UploadView['status'];
    sentBytes: number;
    /** 100 MiB 超（Multipart）のときだけ */
    r2UploadId?: string;
    partsDone: number[];
    createdAt: string;
}
export interface UploadDeps<S extends UploadScope = UploadScope> {
    fetch: typeof fetch;
    token: (scope: S, options?: {
        fresh?: boolean;
    }) => Promise<string>;
    /** ファイル全体を PUT（iOS は裏でも続く送信）。HTTP status を返す */
    putFile: (localUri: string, url: string, headers: Record<string, string>) => Promise<number>;
    /** ファイルの一部を PUT。HTTP status を返す */
    putPart: (localUri: string, range: {
        offset: number;
        length: number;
    }, url: string, headers: Record<string, string>) => Promise<number>;
    now: () => number;
    /** part が済むたびに呼ぶ（途中で落ちても済んだ分を記録に残す） */
    onProgress?: (entry: UploadEntry<S>) => void;
}
export declare class GatewayStatusError extends Error {
    readonly status: number;
    readonly code: string | undefined;
    constructor(status: number, code: string | undefined);
}
/** 送信待ちを作る（Gateway が fileId を決める。ファイルはまだ送らない） */
export declare function beginUpload<S extends UploadScope>(deps: UploadDeps<S>, scope: S, input: {
    bucket: string;
    workspaceId?: string;
    visibility?: 'private' | 'workspace' | 'public';
    name: string;
    contentType: string;
    sizeBytes: number;
    localUri: string;
    source: UploadView['source'];
}): Promise<UploadEntry<S>>;
/**
 * 送信待ちを進める（device-background.md §5.1）。終わった・諦めたものは done / failed を返す。
 * 一時的な失敗は投げる（送信待ちのまま、次の起動・前面復帰で続きから）。
 */
export declare function advanceUpload<S extends UploadScope>(deps: UploadDeps<S>, entry: UploadEntry<S>): Promise<UploadEntry<S>>;
/** SDK に返す 1 件（端末の場所・開き先は出さない） */
export declare function uploadEntryView(entry: UploadEntry): UploadView;
export {};
