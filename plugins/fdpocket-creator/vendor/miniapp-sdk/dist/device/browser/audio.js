import { CONTRACT_HEADER, CONTRACT_VERSION, storageDownloadResponse, } from '@workspace/project-protocol';
import { SdkError } from "../../errors.js";
import { assertUserActive } from "./local.js";
export function createLocalAudio(context) {
    const { env, session } = context;
    let element = null;
    let current = null;
    /** Storage のファイルの再生用 URL（毎回取り直す。署名は短い） */
    async function downloadUrl(fileId) {
        const base = session.gatewayUrl().replace(/\/$/, '');
        const response = await context.fetch(`${base}/v1/storage/files/${encodeURIComponent(fileId)}/download`, {
            headers: {
                authorization: `Bearer ${await session.token()}`,
                [CONTRACT_HEADER]: String(CONTRACT_VERSION),
            },
        });
        if (!response.ok) {
            throw new SdkError('NOT_FOUND', `the track cannot be read (${response.status})`);
        }
        const { url } = storageDownloadResponse.wire.parse(await response.json());
        return url.startsWith('/') ? `${base}${url}` : url;
    }
    const status = () => {
        if (!current || !element)
            return { state: 'idle', index: 0, positionMs: 0, durationMs: 0 };
        const seconds = (value) => (Number.isFinite(value) ? Math.round(value * 1000) : 0);
        return {
            state: current.state === 'playing' && element.paused ? 'paused' : current.state,
            index: current.index,
            positionMs: seconds(element.currentTime),
            durationMs: seconds(element.duration),
        };
    };
    async function load(index, play) {
        const playlist = current;
        const track = playlist?.tracks[index];
        if (!playlist || !track || !element)
            return;
        playlist.index = index;
        playlist.state = 'loading';
        try {
            element.src = await downloadUrl(track.fileId);
            if (current !== playlist)
                return;
            if (env.mediaSession && typeof MediaMetadata === 'function') {
                env.mediaSession.metadata = new MediaMetadata({
                    title: track.title,
                    ...(track.artist ? { artist: track.artist } : {}),
                });
            }
            if (play)
                await element.play();
            playlist.state = play ? 'playing' : 'paused';
        }
        catch (error) {
            console.error('[device] could not load a track', { index, error });
            playlist.state = 'idle';
            throw error;
        }
    }
    const pause = () => {
        element?.pause();
        if (current)
            current.state = 'paused';
    };
    const resume = async () => {
        if (!current)
            return;
        await element?.play();
        current.state = 'playing';
    };
    const skip = (index) => load(index, current?.state !== 'paused');
    function player() {
        if (element)
            return element;
        const created = env.createAudio();
        created.addEventListener('ended', () => {
            if (!current)
                return;
            if (current.index + 1 >= current.tracks.length)
                current.state = 'ended';
            else
                load(current.index + 1, true).catch(() => undefined);
        });
        const session = env.mediaSession;
        session?.setActionHandler('play', () => void resume());
        session?.setActionHandler('pause', pause);
        session?.setActionHandler('previoustrack', () => void skip((current?.index ?? 0) - 1));
        session?.setActionHandler('nexttrack', () => void skip((current?.index ?? 0) + 1));
        element = created;
        return created;
    }
    return {
        handlers: {
            'device.audio.play': async (input) => {
                assertUserActive(env);
                // iOS Safari は、利用者の操作の中で触れた要素だけがあとから鳴らせる
                player().load();
                current = { tracks: input.tracks, index: 0, state: 'loading' };
                await load(input.startIndex ?? 0, true);
                return { state: status().state };
            },
            'device.audio.pause': async () => {
                pause();
                return status();
            },
            'device.audio.resume': async () => {
                await resume();
                return status();
            },
            'device.audio.stop': async () => {
                element?.pause();
                element?.removeAttribute('src');
                current = null;
                return status();
            },
            'device.audio.seek': async ({ positionMs }) => {
                if (element && current)
                    element.currentTime = positionMs / 1000;
                return status();
            },
            'device.audio.skip': async ({ index }) => {
                await skip(index);
                return status();
            },
            'device.audio.status': async () => status(),
        },
    };
}
