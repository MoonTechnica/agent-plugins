import { type LocationBuffer } from './device-location-buffer.ts';
/** これ以上続けられない（サインアウト・権限なし・Project の停止）。記録を止める */
export declare class DeviceStoppedError extends Error {
    readonly reason: string;
    constructor(reason: string);
}
export interface DeliverDeps {
    fetch: typeof fetch;
    token: (options?: {
        fresh?: boolean;
    }) => Promise<string>;
    load: () => Promise<LocationBuffer>;
    save: (buffer: LocationBuffer) => Promise<void>;
    uuid: () => string;
}
/** delivered: 控えが空になった / retry: 次の機会に送り直す / stopped: 記録を止める */
export type DeliverResult = 'delivered' | 'retry' | 'stopped';
/**
 * 控えの位置をミニアプリの API へ束ごとに送る（device-background.md §2.2）。
 * 2xx で控えから消し、送り直しでは同じ batchId を使う。
 */
export declare function deliverLocations(deps: DeliverDeps, target: {
    origin: string;
    deliverTo: string;
}): Promise<DeliverResult>;
