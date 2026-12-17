import { type DeviceFeature, type DeviceStartStatus, type FileVisibility, type WireDeviceAudioStatus, type WireDeviceUpload } from '@workspace/project-protocol';
import type { UiBridge } from '../ui/client.ts';
export type { DeviceFeature };
/** Storage の置き先（`client.storage.bucket(name).upload` の options と同じ意味） */
export interface DeviceStorageTarget {
    bucket: string;
    workspaceId?: string;
    visibility?: FileVisibility;
}
export interface DeviceLocationStatus {
    active: boolean;
    trackId?: string;
    /** ISO 8601（UTC） */
    startedAt?: string;
    /** まだ届けられていない点の数 */
    pending: number;
}
export interface DeviceRecordingStatus {
    active: boolean;
    /** ISO 8601（UTC） */
    startedAt?: string;
    durationMs: number;
}
/** 選んだファイル。`fileId` は送信が終わる前に返る */
export interface DeviceUploadedFile {
    fileId: string;
    name: string;
    contentType: string;
    sizeBytes: number;
}
/**
 * 送信の様子。`source` は `recording` / `pick`、`status` は `queued` / `uploading` / `done` / `failed`
 * （どちらも後から値が増えうる。知らない値は「進行中でも完了でもない」と扱う）
 */
export type DeviceUpload = WireDeviceUpload;
/** 再生の状態。`state` は `idle` / `loading` / `playing` / `paused` / `ended`（後から値が増えうる） */
export type DeviceAudioStatus = WireDeviceAudioStatus;
export interface DeviceAudioTrack {
    /** Storage のファイル（`StorageFile.id`） */
    fileId: string;
    /** ロック画面に出る */
    title: string;
    artist?: string;
}
/** 位置の記録（1 App につき同時に 1 つ）。点は `deliverTo` の api へ本人として POST される */
export interface DeviceLocation {
    /**
     * 記録を始める。**利用者のタップの中から呼ぶ**（そうでなければ `FORBIDDEN`）。初回はアプリが許可を聞き、
     * 許可されなければ `{ status: 'denied' }`
     */
    start(input: {
        /** 許可の画面に出す（1〜200 字） */
        reason: string;
        /** 自分の api App のパス（`apiPath('api', '/track')`） */
        deliverTo: string;
        /** 届く本体にそのまま入る（128 字まで） */
        trackId?: string;
        /** `balanced`（約 100 m。既定）/ `high`（約 10 m） */
        accuracy?: 'balanced' | 'high';
        /** この距離を動くたびに記録する（10〜5000。既定 50） */
        distanceMeters?: number;
    }): Promise<{
        status: DeviceStartStatus;
    }>;
    /** 残りを送ってから止める */
    stop(): Promise<{
        stopped: true;
        pending: number;
    }>;
    status(): Promise<DeviceLocationStatus>;
}
/** 録音（同時に 1 つ）。止めると Storage へ送られる */
export interface DeviceRecording {
    /** 録音を始める。**利用者のタップの中から呼ぶ**。`maxMinutes`（1〜240。既定 120）で自動停止する */
    start(input: {
        reason: string;
        maxMinutes?: number;
    }): Promise<{
        status: DeviceStartStatus;
    }>;
    /** 止めて送信を始める。`fileId` は送信が終わる前に返る（`StorageFile.status` が `active` になってから使う） */
    stop(input: DeviceStorageTarget & {
        name?: string;
    }): Promise<{
        fileId: string;
        durationMs: number;
    }>;
    status(): Promise<DeviceRecordingStatus>;
}
/** ファイルを選んで送る。送信はアプリ側が続け、止まったら続きから送る */
export interface DeviceUploads {
    /** ファイルを選ばせる。**利用者のタップの中から呼ぶ**。やめたら `files` は空 */
    pick(input: DeviceStorageTarget & {
        kind?: 'any' | 'image' | 'video' | 'audio';
    }): Promise<{
        files: DeviceUploadedFile[];
    }>;
    /** 録音と選んだファイルの送信の様子（新しい順・7 日分・50 件まで） */
    list(): Promise<DeviceUpload[]>;
}
/** 音声の再生。スリープ中も続き、次の曲へ進む */
export interface DeviceAudio {
    /** 曲の並び（50 曲まで）を渡して再生する。**利用者のタップの中から呼ぶ** */
    play(input: {
        tracks: DeviceAudioTrack[];
        startIndex?: number;
    }): Promise<{
        state: DeviceAudioStatus['state'];
    }>;
    pause(): Promise<DeviceAudioStatus>;
    resume(): Promise<DeviceAudioStatus>;
    stop(): Promise<DeviceAudioStatus>;
    seek(input: {
        positionMs: number;
    }): Promise<DeviceAudioStatus>;
    skip(input: {
        index: number;
    }): Promise<DeviceAudioStatus>;
    status(): Promise<DeviceAudioStatus>;
}
/**
 * スリープ中も続く端末の機能（device-background.md §2）。FDPocket のスマホアプリで開いたときだけ使える。
 * ミニアプリは画面で「始める・止める」を頼むだけで、続く処理と結果の保存はアプリ側が行う。
 */
export interface Device {
    /** この Host で使える機能（同期）。未接続・Web・デスクトップ・古いアプリでは空 */
    features(): DeviceFeature[];
    readonly location: DeviceLocation;
    readonly recording: DeviceRecording;
    readonly upload: DeviceUploads;
    readonly audio: DeviceAudio;
}
export declare function createDevice(bridge: UiBridge): Device;
