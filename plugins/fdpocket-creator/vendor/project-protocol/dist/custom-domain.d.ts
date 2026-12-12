import { z } from 'zod';
/**
 * ミニアプリの独自ドメイン（custom-domains.md）。作者のドメインを本番（prod）の画面 App の 1 つに結び付ける。
 * 正本は Supabase の `project_app_domains`。origin Worker と Gateway は Workers KV の写し（`ch:{host}`）を読む。
 * 組み立てと検査はここだけで行い、backend-py・SQL は同じ規則をテストで照合する。
 */
/** Workers KV の写しのキーの接頭辞（KV namespace `CUSTOM_HOSTS`） */
export declare const CUSTOM_HOST_KV_PREFIX = "ch:";
/** 逆引き（本番の画面 App のラベル → その App の有効な独自ドメイン）。`fdpocket.dev` のホストの canonical に使う */
export declare const CUSTOM_ORIGIN_KV_PREFIX = "cl:";
export type CustomHostnameRefusal = 'invalid' | 'too_long' | 'wildcard' | 'ip' | 'single_label' | 'reserved';
/**
 * 作者が入力したドメインを、保存する形（小文字・A-label）にする。
 * apex かどうかは DNS を引かないと分からないので、ここでは見ない（Cloudflare の登録で CNAME の向きを検証する）。
 * `reserved` は Platform が使うドメイン（そのものと配下）。
 */
export declare function normalizeCustomHostname(input: string, reserved: readonly string[]): {
    ok: true;
    hostname: string;
} | {
    ok: false;
    reason: CustomHostnameRefusal;
};
/** 正規化済みのホスト名だけを受ける（`normalizeCustomHostname` を通したもの） */
export declare function customOriginOf(hostname: string): string;
export declare function customHostKey(hostname: string): string;
/** `https://{正規化済みのホスト名}` だけ（パス・ポート・http を許さない） */
export declare const customOriginSchema: z.ZodString;
/** 逆引きのキー（custom-domains.md §5.3）。本番の画面 App のラベルだけ */
export declare function customOriginKey(label: string): string;
/**
 * 逆引きの値（`https://{独自ドメイン}`）を読む。無ければ null。
 * 形が壊れた値は例外にする（黙って無視すると、写しの不具合に気づけない）。
 */
export declare function parseCustomOriginCopy(value: string | null): string | null;
/** KV の写しの値。`active` の独自ドメインだけが写される */
export declare const customHostRecordSchema: z.ZodObject<{
    label: z.ZodString;
    projectId: z.ZodUUID;
    appSlug: z.ZodString;
    origin: z.ZodString;
}, z.core.$strict>;
export type CustomHostRecord = z.infer<typeof customHostRecordSchema>;
/**
 * KV から読んだ値を解析する。無ければ null。別のホストの値なら null（写し違いを配信しない）。
 * 形が壊れた値は例外にする（黙って 404 にすると、写しの不具合に気づけない）。
 */
export declare function parseCustomHostRecord(hostname: string, value: string | null): CustomHostRecord | null;
/**
 * Cloudflare が証明書の検証に使うパス。Worker を origin にする構成では、改変せずに通す
 * （https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/start/advanced-settings/worker-as-origin/）。
 */
export declare function isCertificateValidationPath(pathname: string): boolean;
