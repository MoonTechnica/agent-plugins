import { ackBatch, nextBatch } from "./device-location-buffer.js";
import { CONTRACT_HEADER, CONTRACT_VERSION } from "./version.js";
/** これ以上続けられない（サインアウト・権限なし・Project の停止）。記録を止める */
export class DeviceStoppedError extends Error {
    reason;
    constructor(reason) {
        super(reason);
        this.reason = reason;
        this.name = 'DeviceStoppedError';
    }
}
/**
 * 控えの位置をミニアプリの API へ束ごとに送る（device-background.md §2.2）。
 * 2xx で控えから消し、送り直しでは同じ batchId を使う。
 */
export async function deliverLocations(deps, target) {
    const url = `${target.origin}${target.deliverTo}`;
    for (;;) {
        const { batch, buffer } = nextBatch(await deps.load(), deps.uuid);
        if (!batch)
            return 'delivered';
        await deps.save(buffer);
        let status;
        try {
            status = await post(deps, url, batch, false);
            if (status === 401)
                status = await post(deps, url, batch, true);
        }
        catch (error) {
            if (error instanceof DeviceStoppedError) {
                console.warn('[device] location delivery stopped', { reason: error.reason });
                return 'stopped';
            }
            console.warn('[device] location delivery will retry', { error });
            return 'retry';
        }
        if (status >= 200 && status < 300) {
            await deps.save(ackBatch(await deps.load(), batch.batchId));
            continue;
        }
        if (status === 401 || status === 403 || status === 404) {
            console.warn('[device] location delivery stopped', { status });
            return 'stopped';
        }
        console.warn('[device] location delivery will retry', { status });
        return 'retry';
    }
}
async function post(deps, url, body, fresh) {
    const token = await deps.token({ fresh });
    const response = await deps.fetch(url, {
        method: 'POST',
        headers: {
            authorization: `Bearer ${token}`,
            [CONTRACT_HEADER]: String(CONTRACT_VERSION),
            'content-type': 'application/json',
        },
        body: JSON.stringify(body),
    });
    return response.status;
}
