import { advanceUpload, beginUpload, DEVICE_UPLOAD_LIST_MAX, GatewayStatusError, UPLOAD_GIVE_UP_MS, uploadEntryView, } from '@workspace/project-protocol';
import { assertUserActive } from "./local.js";
const ACCEPT = { any: '', image: 'image/*', video: 'video/*', audio: 'audio/*' };
export function createLocalUploads(context) {
    const { env, session } = context;
    let running = null;
    const listKey = () => context.key('uploads');
    const entries = () => {
        const raw = env.store.get(listKey());
        return raw ? JSON.parse(raw) : [];
    };
    const save = (all) => env.store.set(listKey(), JSON.stringify(all));
    const replace = (entry) => save(entries().map((e) => (e.fileId === entry.fileId ? entry : e)));
    const unfinished = (entry) => entry.status === 'queued' || entry.status === 'uploading';
    const files = () => env.files;
    async function blobOf(key) {
        const blob = await files().blobs.get(key);
        // 控えが消えている（ブラウザがサイトのデータを消した）。Gateway に無いのと同じ扱いで失敗にする
        if (!blob)
            throw new GatewayStatusError(404, 'LOCAL_FILE_MISSING');
        return blob;
    }
    /** `Content-Length` はブラウザが本体から付ける（指定は禁止されている） */
    const put = async (url, headers, body) => {
        const allowed = Object.fromEntries(Object.entries(headers).filter(([name]) => name.toLowerCase() !== 'content-length'));
        return (await context.fetch(url, { method: 'PUT', headers: allowed, body })).status;
    };
    const deps = {
        fetch: context.fetch,
        token: (_scope, options) => session.token(options),
        putFile: async (key, url, headers) => put(url, headers, await blobOf(key)),
        putPart: async (key, range, url, headers) => put(url, headers, (await blobOf(key)).slice(range.offset, range.offset + range.length)),
        now: Date.now,
        onProgress: replace,
    };
    /** 終わっていない送信を 1 件ずつ進める。一時的な失敗は次の機会に続きから */
    function run() {
        const key = listKey();
        running ??= files()
            .exclusive(key, async () => {
            const tried = new Set();
            for (;;) {
                if (listKey() !== key)
                    return;
                const next = entries().find((e) => unfinished(e) && !tried.has(e.fileId));
                if (!next)
                    return;
                tried.add(next.fileId);
                context.hold('upload', true);
                let result;
                try {
                    result = await advanceUpload(deps, next);
                }
                catch (error) {
                    console.warn('[device] upload paused', { fileId: next.fileId, error });
                    continue;
                }
                replace(result);
                if (!unfinished(result))
                    await files().blobs.delete(result.localUri);
            }
        })
            .finally(() => {
            running = null;
            context.hold('upload', false);
        });
        return running;
    }
    const background = () => {
        run().catch((error) => console.error('[device] upload queue failed', error));
    };
    /** 控えに積んで送り始める。`fileId` は送信が終わる前に返る */
    async function enqueue(input) {
        const key = crypto.randomUUID();
        await files().blobs.put(key, input.blob);
        let entry;
        try {
            entry = await beginUpload(deps, { gatewayUrl: session.gatewayUrl() }, {
                bucket: input.bucket,
                ...(input.workspaceId ? { workspaceId: input.workspaceId } : {}),
                ...(input.visibility ? { visibility: input.visibility } : {}),
                name: input.name,
                contentType: input.contentType,
                sizeBytes: input.blob.size,
                localUri: key,
                source: input.source,
            });
        }
        catch (error) {
            await files().blobs.delete(key);
            throw error;
        }
        save([entry, ...entries()]);
        background();
        return entry;
    }
    /** 7 日より古い終わった記録を消す */
    function prune() {
        const now = Date.now();
        save(entries().filter((e) => unfinished(e) || now - Date.parse(e.createdAt) <= UPLOAD_GIVE_UP_MS));
    }
    return {
        enqueue,
        resume: () => {
            if (entries().some(unfinished))
                background();
        },
        handlers: {
            'device.upload.pick': async (input) => {
                assertUserActive(env);
                const picked = await files().pick(ACCEPT[input.kind ?? 'any']);
                const result = [];
                for (const file of picked) {
                    const entry = await enqueue({
                        ...input,
                        name: file.name,
                        blob: file.blob,
                        contentType: file.blob.type || 'application/octet-stream',
                        source: 'pick',
                    });
                    result.push({
                        fileId: entry.fileId,
                        name: entry.name,
                        contentType: entry.contentType,
                        sizeBytes: entry.sizeBytes,
                    });
                }
                return { files: result };
            },
            'device.upload.list': async () => {
                prune();
                if (entries().some(unfinished))
                    background();
                return { uploads: entries().slice(0, DEVICE_UPLOAD_LIST_MAX).map(uploadEntryView) };
            },
        },
    };
}
