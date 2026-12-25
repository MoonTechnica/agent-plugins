import "./zod-jitless.js";
import { CONTRACT_VERSION, contextMessage, contextUpdateMessage, DIRECT_AUTH_START_PATH, initMessage, projectTokenClaims, tokenExchangeResponse, } from '@workspace/project-protocol';
import { createAgent } from "./agent/client.js";
import { createAi } from "./ai/client.js";
import { createConnections } from "./connections/client.js";
import { createDbClient } from "./db/client.js";
import { browserEnv } from "./device/browser/browser-env.js";
import { createLocalDevice } from "./device/browser/local.js";
import { createDevice } from "./device/client.js";
import { SdkError } from "./errors.js";
import { createNotifications } from "./notifications/client.js";
import { createProfile } from "./profile/client.js";
import { createPython } from "./python/client.js";
import { createRealtime } from "./realtime/client.js";
import { createSafety } from "./safety/client.js";
import { createStorage } from "./storage/client.js";
import { createTransport, gatewayBase, readResponse } from "./transport.js";
import { createUiBridge } from "./ui/client.js";
import { createUsers } from "./users/client.js";
import { createWorkspaces } from "./workspaces/client.js";
/** 期限のこれだけ前に更新する */
const REFRESH_MARGIN_MS = 60_000;
/** Host の init を待つ時間の既定 */
const HOST_TIMEOUT_MS = 10_000;
/**
 * ブラウザ用の Project SDK（sdk.md §3）。トークンは**メモリだけ**に持つ
 * （localStorage / sessionStorage / cookie に置かない。XSS で持ち出せる場所を作らない）。
 */
export function createClient(options) {
    const fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis);
    /** Host が接続時に渡した Gateway の URL（`options.gateway` があればそれが優先） */
    let hostGateway = null;
    const gateway = () => {
        const url = options.gateway ?? hostGateway;
        if (!url)
            throw new SdkError('HOST_UNAVAILABLE', 'gateway url is not known before the host connects');
        return url;
    };
    const listeners = new Set();
    let held = null;
    let timer;
    let refreshing = null;
    let stopHost;
    /** Host が次のトークンを渡すのを待っている refresh（埋め込みで期限が切れたとき） */
    const hostWaiters = new Set();
    const bridge = createUiBridge();
    /** Host との接続を切る。サインアウトと、Host が別のスコープのトークンを渡したときだけ */
    function detachHost() {
        stopHost?.();
        stopHost = undefined;
    }
    function set(next) {
        held = next;
        clearTimeout(timer);
        timer = undefined;
        if (next) {
            // 失敗は refresh() が session を捨てて通知する。ここで拾うのは未処理の reject を残さないため
            timer = setTimeout(() => void refresh().catch(() => undefined), Math.max(0, next.expiresAt - REFRESH_MARGIN_MS - Date.now()));
        }
        // 失効しても Host との接続は保つ。Host はスーパーアプリのセッションから新しいトークンを渡し直す
        const session = next?.session ?? null;
        for (const listener of listeners)
            listener(session);
    }
    /** トークンの claims を読み、この Project・App のものかを確かめる（署名は Gateway が毎回検証する） */
    function accept(token, expiresAt, session) {
        const claims = projectTokenClaims.wire.safeParse(decodePayload(token));
        if (!claims.success)
            throw new SdkError('UNAUTHENTICATED', 'malformed project token');
        if (claims.data.aud !== options.projectId || claims.data.app !== options.app) {
            throw new SdkError('TOKEN_SCOPE_MISMATCH', 'token is for another project or app');
        }
        return { token, expiresAt: Date.parse(expiresAt), session };
    }
    /**
     * 埋め込みでトークンの期限が切れたとき（スリープ明けなど）は Gateway へ送らず、Host が渡す新しい
     * トークンを待つ。Host は復帰を検知して Supabase のセッションから取り直す（project-host の refresh.ts）。
     *
     * 待ちきれなくてもセッションは捨てない。Host の渡し直しが遅い（回線の復帰待ちなど）だけで、利用者は
     * ログアウトしていない。捨てると App が未ログインの画面を出してしまう。本当に使えなくなったとき
     * （サインアウト・権限なし）は Host が自分の画面で App を覆う。
     */
    function awaitHost() {
        return new Promise((resolve, reject) => {
            const done = (next) => {
                clearTimeout(deadline);
                hostWaiters.delete(done);
                resolve(next.session);
            };
            const deadline = setTimeout(() => {
                hostWaiters.delete(done);
                reject(new SdkError('HOST_UNAVAILABLE', 'host has not provided a fresh token yet', {
                    retryable: true,
                }));
            }, HOST_TIMEOUT_MS);
            hostWaiters.add(done);
        });
    }
    /**
     * Gateway が 401 を返した。埋め込み中の期限切れ（端末と Gateway の時計のずれ・送信中に切れた）は、
     * トークンだけを使えない印にして Host の渡し直しを待つ（次の送信は `awaitHost`）。それ以外はセッションを捨てる。
     */
    function onUnauthenticated(code) {
        if (code === 'SESSION_EXPIRED' && stopHost && held) {
            clearTimeout(timer);
            timer = undefined;
            held = { ...held, expiresAt: 0 };
            return;
        }
        set(null);
    }
    function refresh() {
        refreshing ??= (async () => {
            const current = held;
            if (stopHost && (!current || current.expiresAt <= Date.now()))
                return awaitHost();
            if (!current)
                throw new SdkError('UNAUTHENTICATED', 'no project session');
            let response;
            try {
                response = await fetchImpl(`${gatewayBase(gateway)}/v1/token/refresh`, {
                    method: 'POST',
                    headers: { authorization: `Bearer ${current.token}` },
                });
            }
            catch (cause) {
                throw new SdkError('GATEWAY_UNAVAILABLE', 'gateway is unreachable', {
                    retryable: true,
                    cause,
                });
            }
            try {
                const parsed = tokenExchangeResponse.wire.safeParse(await readResponse(response));
                if (!parsed.success) {
                    throw new SdkError('GATEWAY_UNAVAILABLE', 'unexpected refresh response', {
                        retryable: true,
                    });
                }
                const next = accept(parsed.data.token, parsed.data.expiresAt, parsed.data.session);
                set(next);
                return next.session;
            }
            catch (error) {
                if (error instanceof SdkError && error.code === 'GATEWAY_UNAVAILABLE')
                    throw error;
                // 失効・期限切れ・別のスコープ: 持っているトークンはもう使えない
                set(null);
                if (error instanceof SdkError && error.code === 'TOKEN_SCOPE_MISMATCH')
                    throw error;
                throw new SdkError('SESSION_EXPIRED', 'project session could not be refreshed', {
                    retryable: false,
                    cause: error,
                });
            }
        })().finally(() => {
            refreshing = null;
        });
        return refreshing;
    }
    const auth = {
        async signInWithSuperApp() {
            if (held)
                return;
            const win = options.window ?? globalThis.window;
            if (!win)
                throw new SdkError('HOST_UNAVAILABLE', 'browser is unavailable');
            if (win.parent && win.parent !== win) {
                // すでに Host とつながっているなら、Host が渡し直すトークンを待つ（init は 1 回しか来ない）
                if (stopHost)
                    await awaitHost();
                else
                    await auth.fromHost();
                return;
            }
            if (!win.location)
                throw new SdkError('HOST_UNAVAILABLE', 'browser navigation is unavailable');
            const current = new URL(win.location.href);
            // The App is the one this origin serves (app-origins.md §4.2); its path is the whole pathname
            const target = new URL(DIRECT_AUTH_START_PATH, current.origin);
            target.searchParams.set('path', `${current.pathname}${current.search}${current.hash}`);
            win.location.assign(target.href);
        },
        fromHost({ timeoutMs = HOST_TIMEOUT_MS } = {}) {
            const win = options.window ?? globalThis.window;
            if (!win || win.parent === win || win.parent == null) {
                return Promise.reject(new SdkError('HOST_UNAVAILABLE', 'not embedded in the super app'));
            }
            return new Promise((resolve, reject) => {
                let port;
                const fail = (error) => {
                    cleanup();
                    port?.close();
                    reject(error);
                };
                const deadline = setTimeout(() => fail(new SdkError('HOST_UNAVAILABLE', 'host did not respond')), timeoutMs);
                const cleanup = () => {
                    clearTimeout(deadline);
                    win.removeEventListener('message', onInit);
                };
                function onInit(event) {
                    // Host（親の窓）からの init だけを受ける。MessagePort の上で以後を話す
                    if (event.source !== win?.parent)
                        return;
                    const init = initMessage.wire.safeParse(event.data);
                    const received = event.ports?.[0];
                    if (!init.success || !received)
                        return;
                    win?.removeEventListener('message', onInit);
                    port = received;
                    port.addEventListener('message', (message) => {
                        if (bridge.receive(message.data))
                            return;
                        const context = contextMessage.wire.safeParse(message.data);
                        if (context.success && !held) {
                            try {
                                const next = accept(context.data.token, context.data.expiresAt, context.data.session);
                                clearTimeout(deadline);
                                const connected = received;
                                bridge.attach(connected, context.data.safeArea, context.data.locale, context.data.colorScheme, context.data.device);
                                stopHost = () => {
                                    bridge.detach();
                                    connected.close();
                                };
                                hostGateway = context.data.gatewayUrl;
                                set(next);
                                resolve(next.session);
                            }
                            catch (error) {
                                fail(error);
                            }
                            return;
                        }
                        const update = contextUpdateMessage.wire.safeParse(message.data);
                        if (!update.success || !stopHost)
                            return;
                        if (update.data.safeArea)
                            bridge.setSafeArea(update.data.safeArea);
                        if (update.data.colorScheme)
                            bridge.setColorScheme(update.data.colorScheme);
                        // セッションが切れた後でも受け取る（スリープ明けに Host が取り直したトークンで戻る）
                        const session = update.data.session ?? held?.session;
                        if (update.data.token && update.data.expiresAt && session) {
                            let next;
                            try {
                                next = accept(update.data.token, update.data.expiresAt, session);
                            }
                            catch {
                                // 別のスコープのトークンを渡す Host とは話さない（今のトークンも捨てる）
                                detachHost();
                                set(null);
                                return;
                            }
                            set(next);
                            for (const waiter of [...hostWaiters])
                                waiter(next);
                        }
                    });
                    port.start();
                    port.postMessage({
                        type: 'hello',
                        nonce: init.data.nonce,
                        contract: CONTRACT_VERSION,
                    });
                }
                win.addEventListener('message', onInit);
            });
        },
        session: () => held?.session ?? null,
        onChange(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        can: (permission) => held?.session.permissions.includes(permission) ?? false,
        refresh,
        async signOut() {
            const current = held;
            detachHost();
            set(null);
            if (!current)
                return;
            let response;
            try {
                response = await fetchImpl(`${gatewayBase(gateway)}/v1/token/revoke`, {
                    method: 'POST',
                    headers: { authorization: `Bearer ${current.token}` },
                });
            }
            catch (cause) {
                throw new SdkError('GATEWAY_UNAVAILABLE', 'gateway is unreachable', {
                    retryable: true,
                    cause,
                });
            }
            await readResponse(response);
        },
    };
    // 期限を過ぎたトークンは送らずに更新を試みる。401 はセッションを捨てる
    const transport = createTransport({
        gateway,
        fetch: fetchImpl,
        token: async () => {
            if (!held)
                return null;
            if (held.expiresAt <= Date.now())
                await refresh();
            return held?.token ?? null;
        },
        onUnauthenticated,
    });
    const env = browserEnv();
    const local = env
        ? createLocalDevice({
            projectId: options.projectId,
            app: options.app,
            env,
            fetch: fetchImpl,
            session: {
                userId: () => held?.session.userId ?? null,
                gatewayUrl: () => gatewayBase(gateway),
                token: async ({ fresh } = {}) => {
                    if (!held || fresh || held.expiresAt <= Date.now())
                        await refresh();
                    if (!held)
                        throw new SdkError('UNAUTHENTICATED', 'no project session');
                    return held.token;
                },
                locale: () => bridge.ui.locale(),
            },
        })
        : null;
    // サインインのたびに、前に送り切れなかった分を送る。アプリ（ネイティブ）が受ける環境では控えが無い
    let resumedFor = null;
    listeners.add((session) => {
        if (!session || session.userId === resumedFor)
            return;
        resumedFor = session.userId;
        local?.resume();
    });
    const realtime = createRealtime(transport, gateway, options.webSocket);
    listeners.add((session) => {
        if (!session)
            void realtime.removeAllChannels();
        else
            realtime.reauthenticate();
    });
    return {
        realtime,
        projectId: options.projectId,
        app: options.app,
        auth,
        profile: createProfile(transport),
        connections: createConnections(transport, bridge),
        db: createDbClient(transport),
        idempotent: (key) => ({
            db: createDbClient(transport, { idempotencyKey: key }),
        }),
        storage: createStorage(transport, fetchImpl, gateway),
        ui: bridge.ui,
        safety: createSafety(transport, bridge),
        notifications: createNotifications(transport, bridge),
        workspaces: createWorkspaces(transport),
        users: createUsers(transport),
        ai: createAi(transport, gateway),
        python: createPython(transport),
        agent: createAgent(transport, gateway, realtime),
        device: createDevice(bridge, local),
        get gateway() {
            return gatewayBase(gateway);
        },
        fetch: transport.fetch,
    };
}
/** JWT の payload（base64url の JSON）。読めなければ null */
function decodePayload(token) {
    const part = token.split('.')[1];
    if (!part)
        return null;
    try {
        const binary = atob(part.replaceAll('-', '+').replaceAll('_', '/'));
        return JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
    }
    catch {
        // 形の壊れたトークン。呼び出し側が UNAUTHENTICATED にする
        return null;
    }
}
