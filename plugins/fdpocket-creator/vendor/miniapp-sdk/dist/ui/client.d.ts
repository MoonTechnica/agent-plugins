import { type BridgeOpName, type ColorScheme, type SafeAreaInsets } from '@workspace/project-protocol';
/** 自分が送る op の payload の検査（`client.device` のブラウザ版も、アプリ版と同じ形だけを受ける） */
export declare function assertOpPayload(op: BridgeOpName, payload: unknown): void;
/** Host が送った値のうち、この SDK が知っている明暗だけを使う（知らない値は端末の設定に従う） */
export declare function knownColorScheme(value: unknown): ColorScheme | null;
export interface Ui {
    /** 埋め込み（Host と bridge がつながっている）か直接アクセスか */
    host(): 'superapp' | 'standalone';
    /** Host のロケール。単独起動・接続前はブラウザの言語タグ、取得不能なら en。 */
    locale(): string;
    /** スーパーアプリの共有シート（App 内の相対パスだけ） */
    openShare(input: {
        path: string;
        text?: string;
    }): Promise<void>;
    /** ミニアプリを閉じる */
    close(): Promise<void>;
    /**
     * スーパーアプリのクレジット購入を開く（AI の `QUOTA_EXCEEDED` のときなど。購入画面はミニアプリの中に
     * 作らない。project-ai.md §7）。購入の完了は待たない
     */
    openCredits(): Promise<void>;
    /** 同じ Project の別 App へ（Host が起動を仲介する） */
    navigate(input: {
        app: string;
        path: string;
    }): Promise<void>;
    /** 埋め込まれていないときは 0（現行の SDK と同じ） */
    safeArea(): SafeAreaInsets;
    /** 値が変わったときだけ呼ぶ。戻り値で購読をやめる */
    onSafeAreaChange(listener: (insets: SafeAreaInsets) => void): () => void;
    /**
     * 画面の明暗。埋め込まれていればスーパーアプリの外観の設定、それ以外（ブラウザ・ホーム画面・
     * 明暗を送らない Host）は端末の設定（`prefers-color-scheme`）
     */
    colorScheme(): ColorScheme;
    /** 値が変わったときだけ呼ぶ。戻り値で購読をやめる */
    onColorSchemeChange(listener: (scheme: ColorScheme) => void): () => void;
}
/** auth の bridge（MessagePort）と ui をつなぐ口。client.ts だけが使う */
export interface UiBridge {
    readonly ui: Ui;
    /** Host への op（`ui` 以外の名前空間が使う。`client.safety.report` など）。reply の `result` を返す */
    request(op: BridgeOpName, payload?: unknown): Promise<unknown>;
    attach(port: MessagePort, safeArea: SafeAreaInsets, locale: string, colorScheme?: string | undefined, device?: readonly string[] | undefined): void;
    /** Host が `context.device` で渡した機能の名前（そのまま。未接続・渡さない Host では空） */
    deviceFeatures(): readonly string[];
    setSafeArea(insets: SafeAreaInsets): void;
    setColorScheme(scheme: string): void;
    /** port に届いたメッセージのうち reply を受ける。reply だったら true */
    receive(data: unknown): boolean;
    /** bridge が切れた。返事待ちは HOST_UNAVAILABLE で終える */
    detach(): void;
}
/**
 * `client.ui`（sdk.md §3.4）。操作は bridge の `op` → `reply`（requestId で対応づける）。
 * standalone では no-op にせず `HOST_UNAVAILABLE`（App が分岐できるように）。
 * 利用者の操作（共有シート・権限の確認）を待つことがあるので、返事に期限は付けない。
 */
export declare function createUiBridge(): UiBridge;
