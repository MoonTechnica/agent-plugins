import { SdkError } from "../../errors.js";
import { assertUserActive } from "./local.js";
/** 既定の録音の上限（分。アプリ版と同じ） */
const DEFAULT_MINUTES = 120;
const EXTENSIONS = { 'audio/mp4': 'm4a', 'audio/ogg': 'ogg' };
export function createLocalRecording(context, uploads) {
    const { env } = context;
    let current = null;
    function finish(recording) {
        recording.stopped ??= (async () => {
            clearTimeout(recording.timer);
            const durationMs = Date.now() - recording.startedMs;
            const blob = await recording.recorder.stop();
            context.hold('recording', false);
            return { blob, durationMs };
        })();
        return recording.stopped;
    }
    return {
        handlers: {
            'device.recording.start': async (input) => {
                assertUserActive(env);
                if (current && !current.stopped) {
                    throw new SdkError('CONFLICT', 'a recording is already running');
                }
                const recorder = await env.record?.();
                if (!recorder)
                    return { status: 'denied' };
                if (current)
                    console.warn('[device] replacing an unsaved recording');
                const started = {
                    recorder,
                    startedAt: new Date().toISOString(),
                    startedMs: Date.now(),
                    timer: setTimeout(() => void finish(started), (input.maxMinutes ?? DEFAULT_MINUTES) * 60_000),
                    stopped: null,
                };
                current = started;
                context.hold('recording', true);
                return { status: 'started' };
            },
            'device.recording.stop': async (input) => {
                const recording = current;
                if (!recording)
                    throw new SdkError('NOT_FOUND', 'there is no recording');
                const { blob, durationMs } = await finish(recording);
                const { contentType } = recording.recorder;
                const extension = EXTENSIONS[contentType] ?? 'webm';
                const entry = await uploads.enqueue({
                    ...input,
                    name: input.name ?? `recording-${recording.startedAt.replaceAll(':', '-')}.${extension}`,
                    blob,
                    contentType,
                    source: 'recording',
                });
                current = null;
                return { fileId: entry.fileId, durationMs };
            },
            'device.recording.status': async () => current && !current.stopped
                ? {
                    active: true,
                    startedAt: current.startedAt,
                    durationMs: Date.now() - current.startedMs,
                }
                : { active: false, durationMs: 0 },
        },
    };
}
