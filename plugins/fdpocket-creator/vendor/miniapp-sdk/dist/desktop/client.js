/**
 * FDPocket Desktop（デスクトップ版のシェル）で開いたときだけ使える、この PC のネイティブ機能。
 * docs/designs/desktop-shell/README.md §6。
 *
 * ブラウザやスマホでは `desktop()` は `null` を返す。デスクトップ専用の機能は
 * 「デスクトップ版で開いてください」と案内して、ほかの画面は普通に動かす。
 *
 * 権限（`full-access` / `menu-bar` / `autostart`）は、その PC の利用者が App ごとに許す。
 * 権限の要る呼び出しは、まだ聞いていなければシェルが確認のダイアログを出し、
 * 許されなければ `DesktopError`（`code: 'EPERM'`）になる。拒否は記憶され、二度目は聞かない。
 */
export class DesktopError extends Error {
    code;
    constructor(code, message, options) {
        super(message, options);
        this.name = 'DesktopError';
        this.code = code;
    }
}
const BRIDGE_VERSION = 1;
const CODES = new Set([
    'EPERM',
    'EINVAL',
    'ENOENT',
    'EACCES',
    'EEXIST',
    'EISDIR',
    'ENOTDIR',
    'ENOTEMPTY',
    'EFBIG',
    'EIO',
]);
/** シェルの失敗（`"EPERM: …"` の文字列）を `DesktopError` にする */
function toError(error) {
    if (typeof error === 'string') {
        const match = /^([A-Z]+): ([\s\S]*)$/.exec(error);
        if (match?.[1] && CODES.has(match[1])) {
            return new DesktopError(match[1], match[2] ?? '', { cause: error });
        }
        return new DesktopError('EIO', error, { cause: error });
    }
    const message = error instanceof Error ? error.message : String(error);
    return new DesktopError('EIO', message, { cause: error });
}
function wrap(group) {
    const out = {};
    for (const [name, fn] of Object.entries(group)) {
        out[name] = (...args) => fn(...args).catch((error) => {
            throw toError(error);
        });
    }
    return out;
}
/** FDPocket Desktop の App の窓で開いているときだけ API を返す。それ以外は null */
export function desktop() {
    const host = globalThis.window;
    const bridge = host?.__FDPOCKET_DESKTOP__;
    if (!bridge || bridge.version !== BRIDGE_VERSION)
        return null;
    return {
        permissions: wrap(bridge.permissions),
        fs: wrap(bridge.fs),
        process: wrap(bridge.process),
        os: wrap(bridge.os),
        tray: wrap(bridge.tray),
        window: wrap(bridge.window),
        autostart: wrap(bridge.autostart),
    };
}
