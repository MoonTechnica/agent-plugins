const RECORDING_TYPES = ['audio/mp4', 'audio/webm', 'audio/ogg'];
/** 送るファイルの控え（IndexedDB の 1 ストア） */
function blobStore(factory) {
    let opening = null;
    const open = () => {
        opening ??= new Promise((resolve, reject) => {
            const request = factory.open('fdpocket.device', 1);
            request.onupgradeneeded = () => request.result.createObjectStore('files');
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        return opening;
    };
    const run = async (mode, use) => {
        const db = await open();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction('files', mode);
            const request = use(transaction.objectStore('files'));
            transaction.oncomplete = () => resolve(request.result);
            transaction.onerror = () => reject(transaction.error);
            transaction.onabort = () => reject(transaction.error);
        });
    };
    return {
        get: async (key) => (await run('readonly', (store) => store.get(key))) ?? null,
        put: async (key, blob) => {
            await run('readwrite', (store) => store.put(blob, key));
        },
        delete: async (key) => {
            await run('readwrite', (store) => store.delete(key));
        },
    };
}
/** localStorage が使えないブラウザ（プライベート表示など）では、開いている間だけ覚える */
function keyValue() {
    const memory = new Map();
    let storage = null;
    try {
        storage = globalThis.localStorage ?? null;
    }
    catch (error) {
        console.warn('[device] localStorage is unavailable', error);
    }
    return {
        get: (key) => storage?.getItem(key) ?? memory.get(key) ?? null,
        set(key, value) {
            if (storage)
                storage.setItem(key, value);
            else
                memory.set(key, value);
        },
        remove(key) {
            storage?.removeItem(key);
            memory.delete(key);
        },
    };
}
/** 画面の消灯を抑え、画面の下に案内を出す（閉じられる） */
function keepAwake(message) {
    let lock = null;
    let released = false;
    const acquire = () => {
        if (released || document.visibilityState !== 'visible')
            return;
        navigator.wakeLock
            ?.request('screen')
            .then((next) => {
            if (released)
                return next.release();
            lock = next;
        })
            // 省電力モードなどで断られる。案内は出ているので続ける
            .catch((error) => console.warn('[device] wake lock was refused', error));
    };
    acquire();
    document.addEventListener('visibilitychange', acquire);
    const notice = document.createElement('div');
    notice.setAttribute('role', 'status');
    notice.dataset.fdpocketDeviceNotice = '';
    notice.style.cssText =
        'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147483647;' +
            'display:flex;gap:8px;align-items:center;padding:10px 12px;border-radius:12px;' +
            'background:#1c1c1e;color:#fff;font:13px/1.5 system-ui,sans-serif;box-shadow:0 4px 16px rgb(0 0 0/.3)';
    const text = document.createElement('span');
    text.textContent = message;
    text.style.flex = '1';
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', 'close');
    close.style.cssText =
        'min-width:44px;min-height:44px;border:0;background:transparent;color:inherit;font-size:20px';
    close.addEventListener('click', () => notice.remove());
    notice.append(text, close);
    document.body.append(notice);
    return () => {
        released = true;
        document.removeEventListener('visibilitychange', acquire);
        notice.remove();
        lock?.release().catch((error) => console.warn('[device] wake lock release', error));
    };
}
/** このブラウザで使えるもの。画面の無い環境（SSR・Worker・テスト）では null */
export function browserEnv() {
    if (typeof document === 'undefined' || typeof location === 'undefined')
        return null;
    const media = navigator.mediaDevices;
    const Recorder = globalThis.MediaRecorder;
    return {
        origin: location.origin,
        store: keyValue(),
        userActive: () => navigator.userActivation?.isActive ?? true,
        ...(navigator.geolocation ? { geolocation: navigator.geolocation } : {}),
        ...(typeof media?.getUserMedia === 'function' && Recorder
            ? {
                record: async () => {
                    let stream;
                    try {
                        stream = await media.getUserMedia({ audio: true });
                    }
                    catch (error) {
                        if (error instanceof DOMException && error.name === 'NotAllowedError')
                            return null;
                        throw error;
                    }
                    const type = RECORDING_TYPES.find((name) => Recorder.isTypeSupported(name));
                    const recorder = new Recorder(stream, type ? { mimeType: type } : undefined);
                    const chunks = [];
                    recorder.addEventListener('dataavailable', (event) => chunks.push(event.data));
                    recorder.start(1000);
                    const contentType = (type ?? recorder.mimeType).split(';')[0] || 'audio/webm';
                    return {
                        contentType,
                        stop: () => new Promise((resolve) => {
                            recorder.addEventListener('stop', () => {
                                for (const track of stream.getTracks())
                                    track.stop();
                                resolve(new Blob(chunks, { type: contentType }));
                            });
                            recorder.stop();
                        }),
                    };
                },
            }
            : {}),
        ...(globalThis.indexedDB
            ? {
                files: {
                    pick: (accept) => new Promise((resolve) => {
                        const input = document.createElement('input');
                        input.type = 'file';
                        input.multiple = true;
                        input.accept = accept;
                        input.addEventListener('change', () => resolve(Array.from(input.files ?? [], (file) => ({ name: file.name, blob: file }))));
                        input.addEventListener('cancel', () => resolve([]));
                        input.click();
                    }),
                    blobs: blobStore(globalThis.indexedDB),
                    exclusive: async (name, run) => {
                        if (!navigator.locks)
                            return run();
                        await navigator.locks.request(name, run);
                    },
                },
            }
            : {}),
        ...(typeof Audio === 'function' ? { createAudio: () => new Audio() } : {}),
        ...(navigator.mediaSession ? { mediaSession: navigator.mediaSession } : {}),
        keepAwake,
    };
}
