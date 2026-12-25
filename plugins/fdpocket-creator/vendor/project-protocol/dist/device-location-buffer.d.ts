import { type DeviceLocationBatch } from './device.ts';
/** 端末に残す位置の上限（device-background.md §2.2。1 点 約 150 バイトで AsyncStorage の 1 項目に収まる） */
export declare const LOCATION_BUFFER_MAX_POINTS = 5000;
export type LocationPoint = DeviceLocationBatch['points'][number];
/** 送り終えていない位置。`pending` は送っている束（送り直しで同じ batchId を使う） */
export interface LocationBuffer {
    trackId?: string;
    points: LocationPoint[];
    /** 上限を超えて捨てた数（次に届いた束で数え直す） */
    dropped: number;
    pending: {
        batchId: string;
        size: number;
    } | null;
}
export declare function emptyLocationBuffer(trackId: string | undefined): LocationBuffer;
/** 足して、上限を超えた分は古い順に捨てる（送っている束の点は残す） */
export declare function appendPoints(buffer: LocationBuffer, points: LocationPoint[]): LocationBuffer;
/** 次に送る束。送っている束があればそれをそのまま返す */
export declare function nextBatch(buffer: LocationBuffer, uuid: () => string): {
    batch: DeviceLocationBatch | null;
    buffer: LocationBuffer;
};
/** 届いた束を消す（別の束の返事なら何もしない） */
export declare function ackBatch(buffer: LocationBuffer, batchId: string): LocationBuffer;
