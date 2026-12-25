import { type DeviceUploadPickPayload, type UploadEntry } from '@workspace/project-protocol';
import { type LocalContext } from './local.ts';
export interface NewUpload {
    name: string;
    blob: Blob;
    contentType: string;
    source: 'recording' | 'pick';
    bucket: string;
    workspaceId?: string;
    visibility?: 'private' | 'workspace' | 'public';
}
export declare function createLocalUploads(context: LocalContext): {
    enqueue: (input: NewUpload) => Promise<UploadEntry>;
    resume: () => void;
    handlers: {
        'device.upload.pick': (input: DeviceUploadPickPayload) => Promise<{
            files: {
                fileId: string;
                name: string;
                contentType: string;
                sizeBytes: number;
            }[];
        }>;
        'device.upload.list': () => Promise<{
            uploads: {
                fileId: string;
                bucket: string;
                name: string;
                source: "recording" | "pick";
                status: "failed" | "done" | "queued" | "uploading";
                sentBytes: number;
                totalBytes: number;
                createdAt: string;
            }[];
        }>;
    };
};
