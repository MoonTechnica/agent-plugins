import { z } from 'zod';
import { appPathSchema } from "./app-path.js";
import { contract } from "./contract.js";
import { BUCKET_NAME_PATTERN } from "./manifest.js";
import { fileVisibilitySchema } from "./storage.js";
/**
 * スリープ中も続く端末の機能（`client.device`。device-background.md §2・§3）。
 *
 * ミニアプリは画面で「始める・止める」を頼むだけで、続く処理と結果の保存は FDPocket のスマホアプリ
 * （ネイティブ）が行う。ここにあるのは bridge の `device.*` の payload（App が書き、Host が読む）と
 * 返り値（Host が書き、App が読む）、そして位置の本体（アプリが書き、ミニアプリの api が読む）。
 */
/** Host が `context.device` で伝える機能の名前 */
export const DEVICE_FEATURES = ['location', 'recording', 'upload', 'audio'];
/** 許可の画面に出す理由（ミニアプリが渡す） */
const reasonSchema = z.string().min(1).max(200);
const bucketSchema = z.string().regex(BUCKET_NAME_PATTERN);
const workspaceIdSchema = z.string().min(1);
const fileNameSchema = z.string().min(1).max(255);
const isoSchema = z.iso.datetime();
const countSchema = z.int().nonnegative();
// ---------- 位置の記録 ----------
/** `balanced` は約 100 m、`high` は約 10 m */
export const DEVICE_LOCATION_ACCURACIES = ['balanced', 'high'];
export const DEVICE_LOCATION_DISTANCE_MIN_METERS = 10;
export const DEVICE_LOCATION_DISTANCE_MAX_METERS = 5000;
export const DEVICE_LOCATION_TRACK_ID_MAX = 128;
/** 1 回の POST に入る点の上限 */
export const DEVICE_LOCATION_BATCH_MAX_POINTS = 200;
const trackIdSchema = z.string().min(1).max(DEVICE_LOCATION_TRACK_ID_MAX);
export const deviceLocationStartPayload = contract((o) => o.object({
    reason: reasonSchema,
    /** 位置を届ける先（自分の api App のパス。外の URL へは送らせない） */
    deliverTo: appPathSchema,
    /** 届く本体にそのまま入る（勤務・配達などの単位） */
    trackId: trackIdSchema.optional(),
    accuracy: o.enum(DEVICE_LOCATION_ACCURACIES).optional(),
    distanceMeters: z
        .int()
        .min(DEVICE_LOCATION_DISTANCE_MIN_METERS)
        .max(DEVICE_LOCATION_DISTANCE_MAX_METERS)
        .optional(),
}));
/** 始めた / 利用者が許可しなかった（App ごとの許可か OS の権限） */
export const DEVICE_START_STATUSES = ['started', 'denied'];
export const deviceLocationStartResult = contract((o) => o.object({ status: o.enum(DEVICE_START_STATUSES) }));
export const deviceLocationStopResult = contract((o) => o.object({
    stopped: z.literal(true),
    /** まだ届けられていない点の数（次にアプリを開いたときに送り直す） */
    pending: countSchema,
}));
export const deviceLocationStatus = contract((o) => o.object({
    active: z.boolean(),
    trackId: trackIdSchema.optional(),
    startedAt: isoSchema.optional(),
    pending: countSchema,
}));
/** アプリが `deliverTo` へ POST する本体（同じ束の再送は `batchId` が同じ） */
export const deviceLocationBatch = contract((o) => o.object({
    batchId: z.uuid(),
    trackId: trackIdSchema.optional(),
    /** 端末の控えがあふれて捨てた点の数（前回の送信以降） */
    dropped: countSchema.optional(),
    points: z
        .array(o.object({
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        accuracyMeters: z.number().nonnegative().optional(),
        altitudeMeters: z.number().optional(),
        speedMps: z.number().nonnegative().optional(),
        headingDegrees: z.number().min(0).max(360).optional(),
        recordedAt: isoSchema,
    }))
        .min(1)
        .max(DEVICE_LOCATION_BATCH_MAX_POINTS),
}));
// ---------- 録音 ----------
export const DEVICE_RECORDING_MAX_MINUTES = 240;
export const deviceRecordingStartPayload = contract((o) => o.object({
    reason: reasonSchema,
    /** この分数で自動停止する（省略時は 120） */
    maxMinutes: z.int().min(1).max(DEVICE_RECORDING_MAX_MINUTES).optional(),
}));
export const deviceRecordingStartResult = contract((o) => o.object({ status: o.enum(DEVICE_START_STATUSES) }));
/** Storage の置き先（`client.storage` の upload と同じ意味） */
const storageTarget = {
    bucket: bucketSchema,
    workspaceId: workspaceIdSchema.optional(),
    visibility: fileVisibilitySchema.optional(),
};
export const deviceRecordingStopPayload = contract((o) => o.object({ ...storageTarget, name: fileNameSchema.optional() }));
/** `fileId` は送信が終わる前に返る（`StorageFile.status` が `active` になってから中身を使う） */
export const deviceRecordingStopResult = contract((o) => o.object({ fileId: z.uuid(), durationMs: countSchema }));
export const deviceRecordingStatus = contract((o) => o.object({
    active: z.boolean(),
    startedAt: isoSchema.optional(),
    durationMs: countSchema,
}));
// ---------- ファイルの送信 ----------
export const DEVICE_UPLOAD_KINDS = ['any', 'image', 'video', 'audio'];
/** `upload.list` が返す件数の上限（新しい順・7 日分） */
export const DEVICE_UPLOAD_LIST_MAX = 50;
export const deviceUploadPickPayload = contract((o) => o.object({ ...storageTarget, kind: o.enum(DEVICE_UPLOAD_KINDS).optional() }));
/** 選んだファイル（やめたら空）。送信はアプリ側が続ける */
export const deviceUploadPickResult = contract((o) => o.object({
    files: z.array(o.object({
        fileId: z.uuid(),
        name: fileNameSchema,
        contentType: z.string().min(1),
        sizeBytes: countSchema,
    })),
}));
/** 送信の元（録音 / 選んだファイル） */
export const DEVICE_UPLOAD_SOURCES = ['recording', 'pick'];
/** 待っている → 送っている → 済んだ / 失敗した（7 日たっても終わらない・Gateway に無い） */
export const DEVICE_UPLOAD_STATUSES = ['queued', 'uploading', 'done', 'failed'];
export const deviceUploadListResult = contract((o) => o.object({
    uploads: z
        .array(o.object({
        fileId: z.uuid(),
        bucket: z.string().min(1),
        name: fileNameSchema,
        source: o.enum(DEVICE_UPLOAD_SOURCES),
        status: o.enum(DEVICE_UPLOAD_STATUSES),
        sentBytes: countSchema,
        totalBytes: countSchema,
        createdAt: isoSchema,
    }))
        .max(DEVICE_UPLOAD_LIST_MAX),
}));
// ---------- 音声の再生 ----------
export const DEVICE_AUDIO_MAX_TRACKS = 50;
const trackIndexSchema = z
    .int()
    .min(0)
    .max(DEVICE_AUDIO_MAX_TRACKS - 1);
export const deviceAudioPlayPayload = contract((o) => o.object({
    tracks: z
        .array(o.object({
        /** Storage のファイル（アプリ側が本人として URL を取り直す） */
        fileId: z.uuid(),
        title: z.string().min(1).max(200),
        artist: z.string().min(1).max(200).optional(),
    }))
        .min(1)
        .max(DEVICE_AUDIO_MAX_TRACKS),
    startIndex: trackIndexSchema.optional(),
}));
export const deviceAudioSeekPayload = contract((o) => o.object({ positionMs: countSchema }));
export const deviceAudioSkipPayload = contract((o) => o.object({ index: trackIndexSchema }));
/** `idle` は曲の並びが無い（未再生・stop の後）、`ended` は最後の曲まで終わった */
export const DEVICE_AUDIO_STATES = ['idle', 'loading', 'playing', 'paused', 'ended'];
export const deviceAudioPlayResult = contract((o) => o.object({ state: o.enum(DEVICE_AUDIO_STATES) }));
export const deviceAudioStatus = contract((o) => o.object({
    state: o.enum(DEVICE_AUDIO_STATES),
    index: countSchema,
    positionMs: countSchema,
    durationMs: countSchema,
}));
