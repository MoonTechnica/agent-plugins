/**
 * 公開変数（ブラウザにも届く値）を画面へ配る決まり（environment-variables.md §3.1）。
 * 版のビルドに値を焼き込まず、App のホストの同じオリジンから実行時に配る。画面は `<head>` の同期の
 * script でこれを読み、SDK の `publicEnv` が `globalThis` から取り出す。値を変えても版を作り直さない。
 * 文字列は export の行に書かない（Edge Functions へ写したときの Supabase CLI の誤検出。origin-worker.ts）。
 */
const SCRIPT_PATH = '/_platform/public-env.js';
const GLOBAL_NAME = '__FDPOCKET_PUBLIC_ENV__';
export const PUBLIC_ENV_SCRIPT_PATH = SCRIPT_PATH;
export const PUBLIC_ENV_GLOBAL = GLOBAL_NAME;
/** script の中で文字列が終わらないように、`<` と JS の行終端を \u エスケープする */
function scriptSafeJson(value) {
    return JSON.stringify(value)
        .replaceAll('<', '\\u003c')
        .replaceAll(' ', '\\u2028')
        .replaceAll(' ', '\\u2029');
}
export function renderPublicEnvScript(values) {
    return `globalThis[${JSON.stringify(GLOBAL_NAME)}]=Object.freeze(${scriptSafeJson(values)});\n`;
}
