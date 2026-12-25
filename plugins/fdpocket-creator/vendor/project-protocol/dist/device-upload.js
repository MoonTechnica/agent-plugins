import { multipartPartCount, multipartPartLength, storageBeginResponse, storageCompleteResponse, storageSignPartsResponse, storageSinglePutBeginResponse, usesMultipart, } from "./storage.js";
import { CONTRACT_HEADER, CONTRACT_VERSION } from "./version.js";
/**
 * まとめて署名する part の数。URL は 10 分で切れるので、多く取ると遅い回線では送る前に期限が来る
 * （4 × 16 MiB なら約 110 KB/s 以上で間に合う）
 */
const PARTS_PER_SIGN = 4;
/** これより古い送信待ちは諦める（device-background.md §5.1） */
export const UPLOAD_GIVE_UP_MS = 7 * 24 * 60 * 60 * 1000;
export class GatewayStatusError extends Error {
    status;
    code;
    constructor(status, code) {
        super(`gateway ${status}${code ? ` ${code}` : ''}`);
        this.status = status;
        this.code = code;
        this.name = 'GatewayStatusError';
    }
}
async function call(deps, scope, path, body) {
    const token = await deps.token(scope);
    const response = await deps.fetch(`${scope.gatewayUrl.replace(/\/$/, '')}${path}`, {
        method: 'POST',
        headers: {
            authorization: `Bearer ${token}`,
            [CONTRACT_HEADER]: String(CONTRACT_VERSION),
            'content-type': 'application/json',
        },
        body: JSON.stringify(body),
    });
    const payload = await response.json();
    if (!response.ok) {
        const code = payload?.error?.code;
        throw new GatewayStatusError(response.status, code);
    }
    return payload;
}
/** 送信待ちを作る（Gateway が fileId を決める。ファイルはまだ送らない） */
export async function beginUpload(deps, scope, input) {
    const begun = storageBeginResponse.wire.parse(await call(deps, scope, `/v1/storage/${encodeURIComponent(input.bucket)}/uploads`, {
        name: input.name,
        contentType: input.contentType,
        expectedSize: input.sizeBytes,
        ...(input.workspaceId ? { workspaceId: input.workspaceId } : {}),
        ...(input.visibility ? { visibility: input.visibility } : {}),
    }));
    return {
        fileId: begun.fileId,
        scope,
        bucket: input.bucket,
        name: input.name,
        contentType: input.contentType,
        sizeBytes: input.sizeBytes,
        localUri: input.localUri,
        source: input.source,
        status: 'queued',
        sentBytes: 0,
        ...('multipart' in begun && begun.multipart ? { r2UploadId: begun.multipart.r2UploadId } : {}),
        partsDone: [],
        createdAt: new Date(deps.now()).toISOString(),
    };
}
/**
 * 送信待ちを進める（device-background.md §5.1）。終わった・諦めたものは done / failed を返す。
 * 一時的な失敗は投げる（送信待ちのまま、次の起動・前面復帰で続きから）。
 */
export async function advanceUpload(deps, entry) {
    if (entry.status === 'done' || entry.status === 'failed')
        return entry;
    if (deps.now() - Date.parse(entry.createdAt) > UPLOAD_GIVE_UP_MS) {
        console.warn('[device] giving up an upload after 7 days', { fileId: entry.fileId });
        return { ...entry, status: 'failed' };
    }
    try {
        return usesMultipart(entry.sizeBytes)
            ? await advanceMultipart(deps, entry)
            : await advanceSingle(deps, entry);
    }
    catch (error) {
        if (error instanceof GatewayStatusError && error.status === 404) {
            console.warn('[device] upload no longer exists', { fileId: entry.fileId });
            return { ...entry, status: 'failed' };
        }
        throw error;
    }
}
const uploadPath = (entry, action) => `/v1/storage/uploads/${encodeURIComponent(entry.fileId)}/${action}`;
async function complete(deps, entry) {
    storageCompleteResponse.wire.parse(await call(deps, entry.scope, uploadPath(entry, 'complete'), entry.r2UploadId ? { r2UploadId: entry.r2UploadId } : {}));
    return { ...entry, status: 'done', sentBytes: entry.sizeBytes };
}
async function advanceSingle(deps, entry) {
    if (entry.status === 'uploading') {
        // 裏の送信（iOS）が済んでいれば、ここで確定する
        try {
            return await complete(deps, entry);
        }
        catch (error) {
            if (!(error instanceof GatewayStatusError && error.status === 422))
                throw error;
        }
    }
    const signed = storageSinglePutBeginResponse.wire.parse(await call(deps, entry.scope, uploadPath(entry, 'sign'), {}));
    const uploading = { ...entry, status: 'uploading' };
    deps.onProgress?.(uploading);
    const status = await deps.putFile(entry.localUri, signed.url, signed.headers);
    if (status < 200 || status >= 300)
        throw new GatewayStatusError(status, 'PUT_FAILED');
    return complete(deps, uploading);
}
async function advanceMultipart(deps, entry) {
    const r2UploadId = entry.r2UploadId;
    if (!r2UploadId)
        throw new Error('multipart upload without r2UploadId');
    let current = { ...entry, status: 'uploading' };
    const remaining = Array.from({ length: multipartPartCount(entry.sizeBytes) }, (_, i) => i + 1).filter((n) => !entry.partsDone.includes(n));
    for (let i = 0; i < remaining.length; i += PARTS_PER_SIGN) {
        const partNumbers = remaining.slice(i, i + PARTS_PER_SIGN);
        const signed = storageSignPartsResponse.wire.parse(await call(deps, entry.scope, uploadPath(entry, 'parts'), { r2UploadId, partNumbers }));
        for (const part of signed.parts) {
            const length = multipartPartLength(entry.sizeBytes, part.partNumber);
            const offset = (part.partNumber - 1) * multipartPartLength(entry.sizeBytes, 1);
            const status = await deps.putPart(entry.localUri, { offset, length }, part.url, part.headers);
            if (status < 200 || status >= 300)
                throw new GatewayStatusError(status, 'PUT_FAILED');
            current = {
                ...current,
                partsDone: [...current.partsDone, part.partNumber],
                sentBytes: current.sentBytes + length,
            };
            deps.onProgress?.(current);
        }
    }
    return complete(deps, current);
}
/** SDK に返す 1 件（端末の場所・開き先は出さない） */
export function uploadEntryView(entry) {
    return {
        fileId: entry.fileId,
        bucket: entry.bucket,
        name: entry.name,
        source: entry.source,
        status: entry.status,
        sentBytes: entry.sentBytes,
        totalBytes: entry.sizeBytes,
        createdAt: entry.createdAt,
    };
}
