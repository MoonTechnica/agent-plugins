/**
 * ブラウザ版の `client.device` が使う環境（device-background.md §9.2）。実物は `browserEnv()`、
 * テストは偽物を渡す。**無い API の項目は持たない**（`features()` はここから決まる）。
 */
/** 端末の控え（localStorage と同じ形。同期なので、位置の受け取りと送信の間に割り込まれない） */
export interface KeyValue {
    get(key: string): string | null;
    set(key: string, value: string): void;
    remove(key: string): void;
}
/** 送るファイルの本体の控え（開き直しても続きから送るため） */
export interface BlobStore {
    get(key: string): Promise<Blob | null>;
    put(key: string, blob: Blob): Promise<void>;
    delete(key: string): Promise<void>;
}
export interface PickedFile {
    name: string;
    blob: Blob;
}
export interface BrowserRecorder {
    /** 録れたファイルの型（`audio/mp4` など。パラメータは付けない） */
    contentType: string;
    stop(): Promise<Blob>;
}
export interface BrowserEnv {
    /** App のオリジン（位置の届け先） */
    origin: string;
    store: KeyValue;
    /** 利用者の操作の中か（始める操作の条件。分からないブラウザは true） */
    userActive(): boolean;
    geolocation?: Geolocation;
    /** 録音を始める。利用者が許可しなければ null */
    record?: () => Promise<BrowserRecorder | null>;
    files?: {
        /** ファイルを選ばせる。やめたら空 */
        pick(accept: string): Promise<PickedFile[]>;
        blobs: BlobStore;
        /** 同じ控えを 2 つの画面が同時に送らないようにする */
        exclusive(name: string, run: () => Promise<void>): Promise<void>;
    };
    createAudio?: () => HTMLAudioElement;
    mediaSession?: MediaSession;
    /** 画面の消灯を抑えて案内を出す。戻り値でやめる */
    keepAwake(message: string): () => void;
}
