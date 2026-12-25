import { type DeviceLocationStartPayload } from '@workspace/project-protocol';
import { type LocalContext } from './local.ts';
export declare function createLocalLocation(context: LocalContext): {
    resume: () => void;
    handlers: {
        'device.location.start': (input: DeviceLocationStartPayload) => Promise<{
            status: string;
        }>;
        'device.location.stop': () => Promise<{
            stopped: boolean;
            pending: number;
        }>;
        'device.location.status': () => Promise<{
            pending: number;
            trackId?: string | undefined;
            startedAt?: string | undefined;
            active: boolean;
        }>;
    };
};
