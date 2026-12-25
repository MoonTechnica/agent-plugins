import { DEVICE_FEATURES, deviceAudioPlayResult, deviceAudioStatus, deviceLocationStartResult, deviceLocationStatus, deviceLocationStopResult, deviceRecordingStartResult, deviceRecordingStatus, deviceRecordingStopResult, deviceUploadListResult, deviceUploadPickResult, } from '@workspace/project-protocol';
import { SdkError } from "../errors.js";
import { assertOpPayload } from "../ui/client.js";
const isKnownFeature = (name) => DEVICE_FEATURES.includes(name);
/** 知らない status（後から足された値）は、始まったとは扱わない */
const startStatus = (status) => status === 'started' ? 'started' : 'denied';
export function createDevice(bridge, local = null) {
    const native = () => bridge.deviceFeatures().filter(isKnownFeature);
    const features = () => [...new Set([...native(), ...(local?.features() ?? [])])];
    /** 機能が無い Host には op を送らない（知らない op を古い Host に送らない）。結果は読む側の形で確かめる */
    async function call(feature, op, result, payload) {
        // アプリ（ネイティブ）が受けられる機能はアプリへ、ほかはブラウザ版へ（device-background.md §9.1）
        let answer;
        if (native().includes(feature))
            answer = bridge.request(op, payload);
        else if (local?.features().includes(feature)) {
            assertOpPayload(op, payload);
            answer = local.request(op, payload);
        }
        else {
            throw new SdkError('HOST_UNAVAILABLE', `device.${feature} is not available on this host`);
        }
        const parsed = result.wire.safeParse(await answer);
        if (!parsed.success) {
            throw new SdkError('HOST_UNAVAILABLE', `unexpected result for ${op}`, { retryable: true });
        }
        return parsed.data;
    }
    return {
        features,
        runsInBackground: (feature) => native().includes(feature),
        location: {
            start: async (input) => ({
                status: startStatus((await call('location', 'device.location.start', deviceLocationStartResult, input)).status),
            }),
            stop: async () => {
                const { pending } = await call('location', 'device.location.stop', deviceLocationStopResult);
                return { stopped: true, pending };
            },
            status: () => call('location', 'device.location.status', deviceLocationStatus),
        },
        recording: {
            start: async (input) => ({
                status: startStatus((await call('recording', 'device.recording.start', deviceRecordingStartResult, input))
                    .status),
            }),
            stop: (input) => call('recording', 'device.recording.stop', deviceRecordingStopResult, input),
            status: () => call('recording', 'device.recording.status', deviceRecordingStatus),
        },
        upload: {
            pick: (input) => call('upload', 'device.upload.pick', deviceUploadPickResult, input),
            list: async () => (await call('upload', 'device.upload.list', deviceUploadListResult)).uploads,
        },
        audio: {
            play: (input) => call('audio', 'device.audio.play', deviceAudioPlayResult, input),
            pause: () => call('audio', 'device.audio.pause', deviceAudioStatus),
            resume: () => call('audio', 'device.audio.resume', deviceAudioStatus),
            stop: () => call('audio', 'device.audio.stop', deviceAudioStatus),
            seek: (input) => call('audio', 'device.audio.seek', deviceAudioStatus, input),
            skip: (input) => call('audio', 'device.audio.skip', deviceAudioStatus, input),
            status: () => call('audio', 'device.audio.status', deviceAudioStatus),
        },
    };
}
