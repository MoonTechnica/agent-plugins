import { z } from 'zod';
/** A path inside one App must never escape its launch prefix after URL normalization. */
export declare function isAppPath(path: string): boolean;
/** App 内のパス（同じオリジンの相対パスだけ。外部 URL で別サイトへ飛ばさせない） */
export declare const appPathSchema: z.ZodString;
