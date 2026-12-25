import { appendPoints, deliverLocations, emptyLocationBuffer, } from '@workspace/project-protocol';
import { assertUserActive } from "./local.js";
/** 開いている間に送る間隔（アプリ版の `deferredUpdatesInterval` は 60 秒） */
const FLUSH_INTERVAL_MS = 10_000;
/** 2 点間の距離（m。haversine） */
function metersBetween(a, b) {
    const rad = (degrees) => (degrees * Math.PI) / 180;
    const h = Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
        Math.cos(rad(a.latitude)) *
            Math.cos(rad(b.latitude)) *
            Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
    return 12_742_000 * Math.asin(Math.sqrt(h));
}
function toPoint({ coords, timestamp }) {
    const known = (value) => value !== null && !Number.isNaN(value);
    return {
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracyMeters: coords.accuracy,
        ...(known(coords.altitude) ? { altitudeMeters: coords.altitude } : {}),
        ...(known(coords.speed) && coords.speed >= 0 ? { speedMps: coords.speed } : {}),
        ...(known(coords.heading) && coords.heading >= 0 ? { headingDegrees: coords.heading } : {}),
        recordedAt: new Date(timestamp).toISOString(),
    };
}
export function createLocalLocation(context) {
    const { env, session } = context;
    let active = null;
    let flushing = null;
    let flushedAt = 0;
    const load = () => {
        const raw = env.store.get(context.key('location'));
        return raw ? JSON.parse(raw) : null;
    };
    const save = (saved) => {
        if (saved)
            env.store.set(context.key('location'), JSON.stringify(saved));
        else
            env.store.remove(context.key('location'));
    };
    const pending = () => load()?.buffer.points.length ?? 0;
    function halt() {
        if (active)
            env.geolocation?.clearWatch(active.watch);
        active = null;
        context.hold('location', false);
    }
    /** 控えを api へ送る（同時に 1 本だけ）。届け先の権限が無くなったら記録を止めて控えを消す */
    function flush() {
        flushing ??= (async () => {
            const saved = load();
            if (!saved)
                return;
            flushedAt = Date.now();
            const result = await deliverLocations({
                fetch: context.fetch,
                // トークンが取れないとき（回線・サインアウト）は控えを残して次の機会に送る
                token: session.token,
                load: async () => load()?.buffer ?? emptyLocationBuffer(undefined),
                save: async (buffer) => save({ deliverTo: saved.deliverTo, buffer }),
                uuid: () => crypto.randomUUID(),
            }, { origin: env.origin, deliverTo: saved.deliverTo });
            if (result === 'stopped') {
                halt();
                save(null);
            }
        })().finally(() => {
            flushing = null;
        });
        return flushing;
    }
    /** 利用者の許可。断られたら false。位置がすぐ取れないだけなら始める */
    const allowed = () => new Promise((resolve) => {
        env.geolocation?.getCurrentPosition(() => resolve(true), (error) => resolve(error.code !== error.PERMISSION_DENIED), { maximumAge: 60_000, timeout: 30_000 });
    });
    async function stop() {
        halt();
        if (pending() > 0)
            await flush();
        return { stopped: true, pending: pending() };
    }
    return {
        resume: () => {
            if (pending() > 0)
                void flush();
        },
        handlers: {
            'device.location.start': async (input) => {
                assertUserActive(env);
                if (!(await allowed()))
                    return { status: 'denied' };
                if (active || load())
                    await stop();
                save({ deliverTo: input.deliverTo, buffer: emptyLocationBuffer(input.trackId) });
                const distance = input.distanceMeters ?? 50;
                let last = null;
                flushedAt = 0;
                const watch = env.geolocation.watchPosition((position) => {
                    const saved = load();
                    if (!saved)
                        return;
                    const point = toPoint(position);
                    if (last && metersBetween(last, point) < distance)
                        return;
                    last = point;
                    save({ ...saved, buffer: appendPoints(saved.buffer, [point]) });
                    if (Date.now() - flushedAt >= FLUSH_INTERVAL_MS)
                        void flush();
                }, (error) => console.warn('[device] location update failed', error), { enableHighAccuracy: input.accuracy === 'high' });
                active = {
                    watch,
                    startedAt: new Date().toISOString(),
                    ...(input.trackId ? { trackId: input.trackId } : {}),
                };
                context.hold('location', true);
                return { status: 'started' };
            },
            'device.location.stop': stop,
            'device.location.status': async () => ({
                active: active !== null,
                ...(active ? { startedAt: active.startedAt } : {}),
                ...(active?.trackId ? { trackId: active.trackId } : {}),
                pending: pending(),
            }),
        },
    };
}
