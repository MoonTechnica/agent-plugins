import { z } from 'zod';
/**
 * スリープ中も続く端末の機能（`client.device`。device-background.md §2・§3）。
 *
 * ミニアプリは画面で「始める・止める」を頼むだけで、続く処理と結果の保存は FDPocket のスマホアプリ
 * （ネイティブ）が行う。ここにあるのは bridge の `device.*` の payload（App が書き、Host が読む）と
 * 返り値（Host が書き、App が読む）、そして位置の本体（アプリが書き、ミニアプリの api が読む）。
 */
/** Host が `context.device` で伝える機能の名前 */
export declare const DEVICE_FEATURES: readonly ["location", "recording", "upload", "audio"];
export type DeviceFeature = (typeof DEVICE_FEATURES)[number];
/** `balanced` は約 100 m、`high` は約 10 m */
export declare const DEVICE_LOCATION_ACCURACIES: readonly ["balanced", "high"];
export declare const DEVICE_LOCATION_DISTANCE_MIN_METERS = 10;
export declare const DEVICE_LOCATION_DISTANCE_MAX_METERS = 5000;
export declare const DEVICE_LOCATION_TRACK_ID_MAX = 128;
/** 1 回の POST に入る点の上限 */
export declare const DEVICE_LOCATION_BATCH_MAX_POINTS = 200;
export declare const deviceLocationStartPayload: import("./contract.ts").Contract<z.ZodObject<{
    reason: z.ZodString;
    deliverTo: z.ZodString;
    trackId: z.ZodOptional<z.ZodString>;
    accuracy: z.ZodOptional<z.ZodEnum<{
        balanced: "balanced";
        high: "high";
    }>>;
    distanceMeters: z.ZodOptional<z.ZodInt>;
}, z.core.$strip>>;
export type DeviceLocationStartPayload = z.output<typeof deviceLocationStartPayload.exact>;
/** 始めた / 利用者が許可しなかった（App ごとの許可か OS の権限） */
export declare const DEVICE_START_STATUSES: readonly ["started", "denied"];
export type DeviceStartStatus = (typeof DEVICE_START_STATUSES)[number];
export declare const deviceLocationStartResult: import("./contract.ts").Contract<z.ZodObject<{
    status: z.ZodEnum<{
        started: "started";
        denied: "denied";
    }>;
}, z.core.$strip>>;
export type DeviceLocationStartResult = z.output<typeof deviceLocationStartResult.exact>;
export declare const deviceLocationStopResult: import("./contract.ts").Contract<z.ZodObject<{
    stopped: z.ZodLiteral<true>;
    pending: z.ZodInt;
}, z.core.$strip>>;
export type DeviceLocationStopResult = z.output<typeof deviceLocationStopResult.exact>;
export declare const deviceLocationStatus: import("./contract.ts").Contract<z.ZodObject<{
    active: z.ZodBoolean;
    trackId: z.ZodOptional<z.ZodString>;
    startedAt: z.ZodOptional<z.ZodISODateTime>;
    pending: z.ZodInt;
}, z.core.$strip>>;
export type DeviceLocationStatus = z.output<typeof deviceLocationStatus.exact>;
/** アプリが `deliverTo` へ POST する本体（同じ束の再送は `batchId` が同じ） */
export declare const deviceLocationBatch: import("./contract.ts").Contract<z.ZodObject<{
    batchId: z.ZodUUID;
    trackId: z.ZodOptional<z.ZodString>;
    dropped: z.ZodOptional<z.ZodInt>;
    points: z.ZodArray<z.ZodObject<{
        latitude: z.ZodNumber;
        longitude: z.ZodNumber;
        accuracyMeters: z.ZodOptional<z.ZodNumber>;
        altitudeMeters: z.ZodOptional<z.ZodNumber>;
        speedMps: z.ZodOptional<z.ZodNumber>;
        headingDegrees: z.ZodOptional<z.ZodNumber>;
        recordedAt: z.ZodISODateTime;
    }, z.core.$strip>>;
}, z.core.$strip>>;
export type DeviceLocationBatch = z.output<typeof deviceLocationBatch.exact>;
export type WireDeviceLocationBatch = z.output<typeof deviceLocationBatch.wire>;
export declare const DEVICE_RECORDING_MAX_MINUTES = 240;
export declare const deviceRecordingStartPayload: import("./contract.ts").Contract<z.ZodObject<{
    reason: z.ZodString;
    maxMinutes: z.ZodOptional<z.ZodInt>;
}, z.core.$strip>>;
export type DeviceRecordingStartPayload = z.output<typeof deviceRecordingStartPayload.exact>;
export declare const deviceRecordingStartResult: import("./contract.ts").Contract<z.ZodObject<{
    status: z.ZodEnum<{
        started: "started";
        denied: "denied";
    }>;
}, z.core.$strip>>;
export type DeviceRecordingStartResult = z.output<typeof deviceRecordingStartResult.exact>;
export declare const deviceRecordingStopPayload: import("./contract.ts").Contract<z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    bucket: z.ZodString;
    workspaceId: z.ZodOptional<z.ZodString>;
    visibility: z.ZodOptional<z.ZodEnum<{
        public: "public";
        private: "private";
        workspace: "workspace";
    }>>;
}, z.core.$strip>>;
export type DeviceRecordingStopPayload = z.output<typeof deviceRecordingStopPayload.exact>;
/** `fileId` は送信が終わる前に返る（`StorageFile.status` が `active` になってから中身を使う） */
export declare const deviceRecordingStopResult: import("./contract.ts").Contract<z.ZodObject<{
    fileId: z.ZodUUID;
    durationMs: z.ZodInt;
}, z.core.$strip>>;
export type DeviceRecordingStopResult = z.output<typeof deviceRecordingStopResult.exact>;
export declare const deviceRecordingStatus: import("./contract.ts").Contract<z.ZodObject<{
    active: z.ZodBoolean;
    startedAt: z.ZodOptional<z.ZodISODateTime>;
    durationMs: z.ZodInt;
}, z.core.$strip>>;
export type DeviceRecordingStatus = z.output<typeof deviceRecordingStatus.exact>;
export declare const DEVICE_UPLOAD_KINDS: readonly ["any", "image", "video", "audio"];
/** `upload.list` が返す件数の上限（新しい順・7 日分） */
export declare const DEVICE_UPLOAD_LIST_MAX = 50;
export declare const deviceUploadPickPayload: import("./contract.ts").Contract<z.ZodObject<{
    kind: z.ZodOptional<z.ZodEnum<{
        any: "any";
        image: "image";
        audio: "audio";
        video: "video";
    }>>;
    bucket: z.ZodString;
    workspaceId: z.ZodOptional<z.ZodString>;
    visibility: z.ZodOptional<z.ZodEnum<{
        public: "public";
        private: "private";
        workspace: "workspace";
    }>>;
}, z.core.$strip>>;
export type DeviceUploadPickPayload = z.output<typeof deviceUploadPickPayload.exact>;
/** 選んだファイル（やめたら空）。送信はアプリ側が続ける */
export declare const deviceUploadPickResult: import("./contract.ts").Contract<z.ZodObject<{
    files: z.ZodArray<z.ZodObject<{
        fileId: z.ZodUUID;
        name: z.ZodString;
        contentType: z.ZodString;
        sizeBytes: z.ZodInt;
    }, z.core.$strip>>;
}, z.core.$strip>>;
export type DeviceUploadPickResult = z.output<typeof deviceUploadPickResult.exact>;
/** 送信の元（録音 / 選んだファイル） */
export declare const DEVICE_UPLOAD_SOURCES: readonly ["recording", "pick"];
/** 待っている → 送っている → 済んだ / 失敗した（7 日たっても終わらない・Gateway に無い） */
export declare const DEVICE_UPLOAD_STATUSES: readonly ["queued", "uploading", "done", "failed"];
export declare const deviceUploadListResult: import("./contract.ts").Contract<z.ZodObject<{
    uploads: z.ZodArray<z.ZodObject<{
        fileId: z.ZodUUID;
        bucket: z.ZodString;
        name: z.ZodString;
        source: z.ZodEnum<{
            recording: "recording";
            pick: "pick";
        }>;
        status: z.ZodEnum<{
            queued: "queued";
            failed: "failed";
            done: "done";
            uploading: "uploading";
        }>;
        sentBytes: z.ZodInt;
        totalBytes: z.ZodInt;
        createdAt: z.ZodISODateTime;
    }, z.core.$strip>>;
}, z.core.$strip>>;
export type DeviceUploadListResult = z.output<typeof deviceUploadListResult.exact>;
export type WireDeviceUpload = z.output<typeof deviceUploadListResult.wire>['uploads'][number];
export declare const DEVICE_AUDIO_MAX_TRACKS = 50;
export declare const deviceAudioPlayPayload: import("./contract.ts").Contract<z.ZodObject<{
    tracks: z.ZodArray<z.ZodObject<{
        fileId: z.ZodUUID;
        title: z.ZodString;
        artist: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    startIndex: z.ZodOptional<z.ZodInt>;
}, z.core.$strip>>;
export type DeviceAudioPlayPayload = z.output<typeof deviceAudioPlayPayload.exact>;
export declare const deviceAudioSeekPayload: import("./contract.ts").Contract<z.ZodObject<{
    positionMs: z.ZodInt;
}, z.core.$strip>>;
export type DeviceAudioSeekPayload = z.output<typeof deviceAudioSeekPayload.exact>;
export declare const deviceAudioSkipPayload: import("./contract.ts").Contract<z.ZodObject<{
    index: z.ZodInt;
}, z.core.$strip>>;
export type DeviceAudioSkipPayload = z.output<typeof deviceAudioSkipPayload.exact>;
/** `idle` は曲の並びが無い（未再生・stop の後）、`ended` は最後の曲まで終わった */
export declare const DEVICE_AUDIO_STATES: readonly ["idle", "loading", "playing", "paused", "ended"];
export declare const deviceAudioPlayResult: import("./contract.ts").Contract<z.ZodObject<{
    state: z.ZodEnum<{
        idle: "idle";
        loading: "loading";
        playing: "playing";
        paused: "paused";
        ended: "ended";
    }>;
}, z.core.$strip>>;
export type DeviceAudioPlayResult = z.output<typeof deviceAudioPlayResult.exact>;
export declare const deviceAudioStatus: import("./contract.ts").Contract<z.ZodObject<{
    state: z.ZodEnum<{
        idle: "idle";
        loading: "loading";
        playing: "playing";
        paused: "paused";
        ended: "ended";
    }>;
    index: z.ZodInt;
    positionMs: z.ZodInt;
    durationMs: z.ZodInt;
}, z.core.$strip>>;
export type DeviceAudioStatus = z.output<typeof deviceAudioStatus.exact>;
export type WireDeviceAudioStatus = z.output<typeof deviceAudioStatus.wire>;
