import { type DeviceAudioPlayPayload } from '@workspace/project-protocol';
import { type LocalContext } from './local.ts';
export declare function createLocalAudio(context: LocalContext): {
    handlers: {
        'device.audio.play': (input: DeviceAudioPlayPayload) => Promise<{
            state: "ended" | "playing" | "idle" | "loading" | "paused";
        }>;
        'device.audio.pause': () => Promise<{
            state: "ended" | "playing" | "idle" | "loading" | "paused";
            index: number;
            positionMs: number;
            durationMs: number;
        }>;
        'device.audio.resume': () => Promise<{
            state: "ended" | "playing" | "idle" | "loading" | "paused";
            index: number;
            positionMs: number;
            durationMs: number;
        }>;
        'device.audio.stop': () => Promise<{
            state: "ended" | "playing" | "idle" | "loading" | "paused";
            index: number;
            positionMs: number;
            durationMs: number;
        }>;
        'device.audio.seek': ({ positionMs }: {
            positionMs: number;
        }) => Promise<{
            state: "ended" | "playing" | "idle" | "loading" | "paused";
            index: number;
            positionMs: number;
            durationMs: number;
        }>;
        'device.audio.skip': ({ index }: {
            index: number;
        }) => Promise<{
            state: "ended" | "playing" | "idle" | "loading" | "paused";
            index: number;
            positionMs: number;
            durationMs: number;
        }>;
        'device.audio.status': () => Promise<{
            state: "ended" | "playing" | "idle" | "loading" | "paused";
            index: number;
            positionMs: number;
            durationMs: number;
        }>;
    };
};
