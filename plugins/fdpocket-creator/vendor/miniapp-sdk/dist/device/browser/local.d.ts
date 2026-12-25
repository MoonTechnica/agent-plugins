import { type BridgeOpName, type DeviceFeature } from '@workspace/project-protocol';
import type { BrowserEnv } from './env.ts';
/** ブラウザ版が本人として Gateway と App の api を呼ぶための手がかり */
export interface LocalSession {
    /** 未サインイン・Host の接続前は null（その間は何も使えない） */
    userId(): string | null;
    gatewayUrl(): string;
    token(options?: {
        fresh?: boolean;
    }): Promise<string>;
    locale(): string;
}
export interface LocalContext {
    env: BrowserEnv;
    session: LocalSession;
    fetch: typeof globalThis.fetch;
    /** 控えの鍵。本人ごとに分ける（同じブラウザの別の人の分を送らない・見せない） */
    key(name: string): string;
    /** 動いている間の画面の消灯の抑止と案内（機能が 1 つでも動いていれば続ける） */
    hold(name: string, active: boolean): void;
}
export interface LocalDevice {
    features(): DeviceFeature[];
    /** bridge の `device.*` と同じ op を、同じ形の結果で受ける */
    request(op: BridgeOpName, payload?: unknown): Promise<unknown>;
    /** 送り残し（位置・ファイル）を送る。サインインのたびに呼ぶ */
    resume(): void;
}
export declare function createLocalDevice(input: {
    projectId: string;
    app: string;
    env: BrowserEnv;
    session: LocalSession;
    fetch: typeof globalThis.fetch;
}): LocalDevice;
/** 始める操作は利用者の操作の中だけ（アプリ版と同じ約束） */
export declare function assertUserActive(env: BrowserEnv): void;
