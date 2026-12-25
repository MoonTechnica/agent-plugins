import { DEVICE_LOCATION_BATCH_MAX_POINTS } from "./device.js";
/** 端末に残す位置の上限（device-background.md §2.2。1 点 約 150 バイトで AsyncStorage の 1 項目に収まる） */
export const LOCATION_BUFFER_MAX_POINTS = 5_000;
export function emptyLocationBuffer(trackId) {
    return { ...(trackId ? { trackId } : {}), points: [], dropped: 0, pending: null };
}
/** 足して、上限を超えた分は古い順に捨てる（送っている束の点は残す） */
export function appendPoints(buffer, points) {
    const all = [...buffer.points, ...points];
    const over = all.length - LOCATION_BUFFER_MAX_POINTS;
    if (over <= 0)
        return { ...buffer, points: all };
    const keep = buffer.pending?.size ?? 0;
    return {
        ...buffer,
        points: [...all.slice(0, keep), ...all.slice(keep + over)],
        dropped: buffer.dropped + over,
    };
}
/** 次に送る束。送っている束があればそれをそのまま返す */
export function nextBatch(buffer, uuid) {
    if (buffer.points.length === 0)
        return { batch: null, buffer };
    const pending = buffer.pending ?? {
        batchId: uuid(),
        size: Math.min(buffer.points.length, DEVICE_LOCATION_BATCH_MAX_POINTS),
    };
    const batch = {
        batchId: pending.batchId,
        ...(buffer.trackId ? { trackId: buffer.trackId } : {}),
        ...(buffer.dropped > 0 ? { dropped: buffer.dropped } : {}),
        points: buffer.points.slice(0, pending.size),
    };
    return { batch, buffer: { ...buffer, pending } };
}
/** 届いた束を消す（別の束の返事なら何もしない） */
export function ackBatch(buffer, batchId) {
    if (buffer.pending?.batchId !== batchId)
        return buffer;
    return {
        ...buffer,
        points: buffer.points.slice(buffer.pending.size),
        dropped: 0,
        pending: null,
    };
}
