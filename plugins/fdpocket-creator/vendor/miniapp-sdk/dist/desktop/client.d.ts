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
/** App が求められる権限 */
export type DesktopPermission = 'full-access' | 'menu-bar' | 'autostart';
export type DesktopPermissionState = 'granted' | 'denied' | 'prompt';
export type DesktopPermissions = Record<DesktopPermission, DesktopPermissionState>;
/** `DesktopError.code`。ファイルの失敗は OS の errno に寄せた名前 */
export type DesktopErrorCode = 'EPERM' | 'EINVAL' | 'ENOENT' | 'EACCES' | 'EEXIST' | 'EISDIR' | 'ENOTDIR' | 'ENOTEMPTY' | 'EFBIG' | 'EIO';
export declare class DesktopError extends Error {
    readonly code: DesktopErrorCode;
    constructor(code: DesktopErrorCode, message: string, options?: {
        cause?: unknown;
    });
}
export interface DirEntry {
    name: string;
    isFile: boolean;
    isDirectory: boolean;
    isSymbolicLink: boolean;
}
export interface ExecOptions {
    /** 作業ディレクトリ。`~` と相対パスはホームから */
    cwd?: string;
    /** 追加する環境変数 */
    env?: Record<string, string>;
    /** 標準入力に渡す文字列 */
    stdin?: string;
    /** 上限（ミリ秒）。既定 60 秒・最大 10 分。超えると止めて `timedOut: true` */
    timeoutMs?: number;
}
export interface ExecResult {
    /** 終了コード。シグナルで止まったときは null */
    code: number | null;
    stdout: string;
    stderr: string;
    /** 出力が 1 MiB を超えて切り詰めた */
    truncated: boolean;
    timedOut: boolean;
}
export interface TrayMenuItem {
    id: string;
    label: string;
    enabled?: boolean;
}
export interface TrayOptions {
    /** メニューバーに出す短い文字（macOS） */
    title?: string;
    tooltip?: string;
    /** 最大 20 項目 */
    menu?: TrayMenuItem[];
    /** 項目が選ばれた（項目の無いトレイを押したときは null） */
    onSelect?: (id: string | null) => void;
}
/**
 * パスは `~`・`~/…`・相対パスならホームから、絶対パスはそのまま。
 * `full-access` が要る（ファイル・プログラムの起動）。
 */
export interface Desktop {
    permissions: {
        state(): Promise<DesktopPermissions>;
        /** まだ聞いていない権限だけをまとめて聞く（拒否済みは聞かない） */
        request(names: DesktopPermission[]): Promise<DesktopPermissions>;
    };
    fs: {
        readTextFile(path: string): Promise<string>;
        writeTextFile(path: string, data: string, options?: {
            append?: boolean;
        }): Promise<void>;
        readDir(path: string): Promise<DirEntry[]>;
        exists(path: string): Promise<boolean>;
        mkdir(path: string, options?: {
            recursive?: boolean;
        }): Promise<void>;
        remove(path: string, options?: {
            recursive?: boolean;
        }): Promise<void>;
    };
    process: {
        /** シェルは通さない（`program` と `args` をそのまま渡す。パイプやリダイレクトは使えない） */
        exec(program: string, args?: string[], options?: ExecOptions): Promise<ExecResult>;
    };
    os: {
        platform(): Promise<{
            platform: string;
            arch: string;
        }>;
    };
    /** メニューバー（`menu-bar` が要る）。置いている間は窓を閉じても App が動き続ける */
    tray: {
        set(options: TrayOptions): Promise<void>;
        remove(): Promise<void>;
    };
    window: {
        show(): Promise<void>;
        hide(): Promise<void>;
    };
    /** ログイン時にこの App を開く（`autostart` が要る） */
    autostart: {
        state(): Promise<{
            enabled: boolean;
        }>;
        set(enabled: boolean): Promise<{
            enabled: boolean;
        }>;
    };
}
/** FDPocket Desktop の App の窓で開いているときだけ API を返す。それ以外は null */
export declare function desktop(): Desktop | null;
