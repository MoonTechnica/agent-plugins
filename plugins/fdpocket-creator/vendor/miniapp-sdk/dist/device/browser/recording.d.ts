import type { DeviceRecordingStartPayload, DeviceRecordingStopPayload } from '@workspace/project-protocol';
import { type LocalContext } from './local.ts';
import type { createLocalUploads } from './upload.ts';
export declare function createLocalRecording(context: LocalContext, uploads: ReturnType<typeof createLocalUploads>): {
    handlers: {
        'device.recording.start': (input: DeviceRecordingStartPayload) => Promise<{
            status: string;
        }>;
        'device.recording.stop': (input: DeviceRecordingStopPayload) => Promise<{
            fileId: string;
            durationMs: number;
        }>;
        'device.recording.status': () => Promise<{
            active: boolean;
            startedAt: string;
            durationMs: number;
        } | {
            active: boolean;
            durationMs: number;
            startedAt?: undefined;
        }>;
    };
};
