import { z } from 'zod';
import { parseOriginLabel } from "./origin.js";
/**
 * ミニアプリの独自ドメイン（custom-domains.md）。作者のドメインを本番（prod）の画面 App の 1 つに結び付ける。
 * 正本は Supabase の `project_app_domains`。origin Worker と Gateway は Workers KV の写し（`ch:{host}`）を読む。
 * 組み立てと検査はここだけで行い、backend-py・SQL は同じ規則をテストで照合する。
 */
/** Workers KV の写しのキーの接頭辞（KV namespace `CUSTOM_HOSTS`） */
export const CUSTOM_HOST_KV_PREFIX = 'ch:';
/** 逆引き（本番の画面 App のラベル → その App の有効な独自ドメイン）。`fdpocket.dev` のホストの canonical に使う */
export const CUSTOM_ORIGIN_KV_PREFIX = 'cl:';
/** RFC 1035 のホスト名の上限（末尾の `.` を除く） */
const HOSTNAME_MAX = 253;
const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;
const NORMALIZED = /^(?=.{1,253}$)(?:(?!-)[a-z0-9-]{1,63}(?<!-)\.)+(?!-)[a-z0-9-]{1,63}(?<!-)$/;
const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/;
/**
 * 作者が入力したドメインを、保存する形（小文字・A-label）にする。
 * apex かどうかは DNS を引かないと分からないので、ここでは見ない（Cloudflare の登録で CNAME の向きを検証する）。
 * `reserved` は Platform が使うドメイン（そのものと配下）。
 */
export function normalizeCustomHostname(input, reserved) {
    const trimmed = input.trim().replace(/\.$/, '');
    if (trimmed === '' || /[/:@?#\s[\]\\]/.test(trimmed))
        return { ok: false, reason: 'invalid' };
    if (trimmed.startsWith('*.'))
        return { ok: false, reason: 'wildcard' };
    let hostname;
    try {
        // WHATWG URL がドメインを IDNA（UTS #46）で A-label にする。それ以外の部分は付けていない
        hostname = new URL(`https://${trimmed}`).hostname;
    }
    catch (error) {
        if (error instanceof TypeError)
            return { ok: false, reason: 'invalid' };
        throw error;
    }
    if (IPV4.test(hostname))
        return { ok: false, reason: 'ip' };
    if (hostname.length > HOSTNAME_MAX)
        return { ok: false, reason: 'too_long' };
    const labels = hostname.split('.');
    if (labels.some((label) => !LABEL.test(label)))
        return { ok: false, reason: 'invalid' };
    if (labels.length < 2)
        return { ok: false, reason: 'single_label' };
    // 最上位のラベルが数字だけのものはドメインではない
    if (/^\d+$/.test(labels.at(-1) ?? ''))
        return { ok: false, reason: 'invalid' };
    if (reserved.some((domain) => hostname === domain || hostname.endsWith(`.${domain}`)))
        return { ok: false, reason: 'reserved' };
    return { ok: true, hostname };
}
/** 正規化済みのホスト名だけを受ける（`normalizeCustomHostname` を通したもの） */
export function customOriginOf(hostname) {
    if (!NORMALIZED.test(hostname))
        throw new Error('invalid custom hostname');
    return `https://${hostname}`;
}
export function customHostKey(hostname) {
    return `${CUSTOM_HOST_KV_PREFIX}${hostname}`;
}
/** `https://{正規化済みのホスト名}` だけ（パス・ポート・http を許さない） */
export const customOriginSchema = z
    .string()
    .refine((origin) => origin.startsWith('https://') && NORMALIZED.test(origin.slice('https://'.length)), 'invalid custom origin');
/** 本番の画面 App のラベル（入口・main・セッションには独自ドメインを付けない） */
const productionAppLabelSchema = z.string().refine((label) => {
    const parsed = parseOriginLabel(label);
    return parsed !== null && parsed.app !== null && parsed.environment.kind === 'prod';
}, 'not a production App label');
/** 逆引きのキー（custom-domains.md §5.3）。本番の画面 App のラベルだけ */
export function customOriginKey(label) {
    return `${CUSTOM_ORIGIN_KV_PREFIX}${productionAppLabelSchema.parse(label)}`;
}
/**
 * 逆引きの値（`https://{独自ドメイン}`）を読む。無ければ null。
 * 形が壊れた値は例外にする（黙って無視すると、写しの不具合に気づけない）。
 */
export function parseCustomOriginCopy(value) {
    return value === null ? null : customOriginSchema.parse(value);
}
/** KV の写しの値。`active` の独自ドメインだけが写される */
export const customHostRecordSchema = z.strictObject({
    label: productionAppLabelSchema,
    projectId: z.uuid(),
    appSlug: z.string().regex(/^[a-z][a-z0-9-]{1,31}$/),
    origin: customOriginSchema,
});
/**
 * KV から読んだ値を解析する。無ければ null。別のホストの値なら null（写し違いを配信しない）。
 * 形が壊れた値は例外にする（黙って 404 にすると、写しの不具合に気づけない）。
 */
export function parseCustomHostRecord(hostname, value) {
    if (value === null)
        return null;
    const record = customHostRecordSchema.parse(JSON.parse(value));
    return record.origin === customOriginOf(hostname) ? record : null;
}
/**
 * Cloudflare が証明書の検証に使うパス。Worker を origin にする構成では、改変せずに通す
 * （https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/start/advanced-settings/worker-as-origin/）。
 */
export function isCertificateValidationPath(pathname) {
    return /^\/\.well-known\/(?:acme-challenge|pki-validation)\/[^/]+$/.test(pathname);
}
