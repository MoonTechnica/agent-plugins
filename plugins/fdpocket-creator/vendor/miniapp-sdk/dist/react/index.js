import { QueryClientProvider } from '@tanstack/react-query';
import { QuerySettingsProvider } from '@zenstackhq/tanstack-query/react';
import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, } from 'react';
import { initialAgentRunState } from "../agent/state.js";
/**
 * `@workspace/miniapp-sdk/react`（sdk.md §3.6）。データのフックは ZenStack 公式
 * （`@zenstackhq/tanstack-query/react`）をそのまま使い、自前のラッパは書かない。
 * Provider が endpoint（`{gateway}/v1/db`）と SDK の fetch（トークン付き・失敗は SdkError）を渡す。
 *
 * ```ts
 * const hooks = useClientQueries(schema)
 * const docs = hooks.document.useFindMany({ where: { workspaceId } })
 * const pages = hooks.document.useInfiniteFindMany({ take: 20 }, { getNextPageParam })
 * ```
 * queryKey は ZenStack の形（`getQueryKey`）。書き込みのフックは関係するモデルのクエリを自動で読み直す。
 * `$transaction` のフックは型に出るが Gateway が受けない（sdk.md §3.2）。
 */
export { getQueryKey, useClientQueries, useModelQueries, } from '@zenstackhq/tanstack-query/react';
/** 接続前の endpoint の仮の頭。fetch が実際の Gateway の URL に置き換える */
const DEFERRED_GATEWAY = 'https://gateway.deferred.invalid';
const ProjectContext = createContext(null);
export function ProjectProvider(props) {
    const { client, queryClient, children } = props;
    // Gateway の URL は接続後に Host から届く。描画の時点では引かず、送る時に差し替える
    const settings = useMemo(() => ({
        endpoint: `${DEFERRED_GATEWAY}/v1/db`,
        fetch: ((input, init) => client.fetch(input.startsWith(DEFERRED_GATEWAY)
            ? `${client.gateway}${input.slice(DEFERRED_GATEWAY.length)}`
            : input, init)),
    }), [client]);
    return createElement(ProjectContext.Provider, { value: client }, createElement(QueryClientProvider, { client: queryClient }, createElement(QuerySettingsProvider, { value: settings }, children)));
}
/** Provider の client（`auth` / `storage` / `ui`） */
export function useProjectClient() {
    const client = useContext(ProjectContext);
    if (!client)
        throw new Error('useProjectClient must be used inside <ProjectProvider>');
    return client;
}
/** 現在の Session（無ければ null）。受け取り・更新・失効で描画し直す */
export function useSession() {
    const { auth } = useProjectClient();
    return useSyncExternalStore((onChange) => auth.onChange(onChange), () => auth.session());
}
/** Host の表示言語。接続・失効で更新し、単独起動時はブラウザ言語に従う。 */
export function useLocale() {
    const { auth, ui } = useProjectClient();
    return useSyncExternalStore((onChange) => auth.onChange(onChange), () => ui.locale());
}
/** Host のセーフエリア（埋め込まれていなければ 0） */
export function useSafeArea() {
    const { ui } = useProjectClient();
    return useSyncExternalStore((onChange) => ui.onSafeAreaChange(onChange), () => ui.safeArea());
}
/** 画面の明暗（埋め込みならスーパーアプリの設定、それ以外は端末の設定）。`.dark` の付け外しに使う */
export function useColorScheme() {
    const { ui } = useProjectClient();
    return useSyncExternalStore((onChange) => ui.onColorSchemeChange(onChange), () => ui.colorScheme());
}
/**
 * Managed Agent の run の様子（project-agent.md §3.5）。`client.agent.watch(runId)` を購読し、
 * `{ status, messages, draft, activities, credits, error }` を返す。`runId` が変わる・外れると前の購読を閉じる。
 * `null` なら何も見ない。`activities` は動いている作業と、終わって `keepFinishedMs`（既定 4 秒）以内の作業。
 * 表示の部品は持たない（作業の行・吹き出しは各ミニアプリが作る）
 */
export function useAgentRun(runId, options = {}) {
    const { agent } = useProjectClient();
    const { keepFinishedMs } = options;
    const [view, setView] = useState(null);
    useEffect(() => {
        if (!runId) {
            setView(null);
            return;
        }
        const next = agent.watch(runId, keepFinishedMs === undefined ? {} : { keepFinishedMs });
        setView(next);
        return () => next.close();
    }, [agent, runId, keepFinishedMs]);
    const empty = useMemo(() => initialAgentRunState(runId), [runId]);
    const subscribe = useCallback((onChange) => (view ? view.subscribe(onChange) : () => { }), [view]);
    const state = useSyncExternalStore(subscribe, () => view?.getState() ?? empty);
    // runId を変えた直後（前の view が残っている描画）は前の run の状態を出さない
    return state.runId === runId ? state : empty;
}
