import { DEVICE_FEATURES } from '@workspace/project-protocol';
import { SdkError } from "../../errors.js";
import { createLocalAudio } from "./audio.js";
import { createLocalLocation } from "./location.js";
import { createLocalRecording } from "./recording.js";
import { createLocalUploads } from "./upload.js";
const NOTICE = {
    ja: 'この画面を開いている間だけ続きます。画面を消しても続けるには、プレビューではなく、FDPocket のスマホアプリでアプリを開いてください。',
    en: 'This continues only while this page is open. To keep it going with the screen off, open the app itself, not a preview, in the FDPocket mobile app.',
};
export function createLocalDevice(input) {
    const { env, session } = input;
    const held = new Set();
    let release = null;
    const context = {
        env,
        session,
        fetch: input.fetch,
        key: (name) => `fdpocket.device.${input.projectId}.${input.app}.${session.userId() ?? ''}.${name}`,
        hold(name, active) {
            if (active)
                held.add(name);
            else
                held.delete(name);
            if (held.size > 0 && !release) {
                release = env.keepAwake(session.locale().startsWith('ja') ? NOTICE.ja : NOTICE.en);
            }
            else if (held.size === 0 && release) {
                release();
                release = null;
            }
        },
    };
    const location = createLocalLocation(context);
    const uploads = createLocalUploads(context);
    const recording = createLocalRecording(context, uploads);
    const audio = createLocalAudio(context);
    const handlers = {
        ...location.handlers,
        ...recording.handlers,
        ...uploads.handlers,
        ...audio.handlers,
    };
    const available = {
        location: Boolean(env.geolocation),
        recording: Boolean(env.record && env.files),
        upload: Boolean(env.files),
        audio: Boolean(env.createAudio),
    };
    return {
        features: () => (session.userId() ? DEVICE_FEATURES.filter((name) => available[name]) : []),
        request(op, payload) {
            const handler = handlers[op];
            if (!handler)
                return Promise.reject(new SdkError('HOST_UNAVAILABLE', `${op} is unavailable`));
            // 利用者の操作かの確認は、呼ばれた直後（await の前）に各 handler が行う
            return handler(payload);
        },
        resume() {
            if (!session.userId())
                return;
            if (available.location)
                location.resume();
            if (available.upload)
                uploads.resume();
        },
    };
}
/** 始める操作は利用者の操作の中だけ（アプリ版と同じ約束） */
export function assertUserActive(env) {
    if (!env.userActive()) {
        throw new SdkError('FORBIDDEN', 'call this from a user gesture (tap or click)');
    }
}
