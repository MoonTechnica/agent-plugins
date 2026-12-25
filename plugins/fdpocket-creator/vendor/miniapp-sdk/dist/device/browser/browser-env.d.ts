import type { BrowserEnv } from './env.ts';
/** このブラウザで使えるもの。画面の無い環境（SSR・Worker・テスト）では null */
export declare function browserEnv(): BrowserEnv | null;
