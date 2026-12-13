/**
 * 公開変数（`project.yaml` の `variables`。environment-variables.md §3.1）。値は配信元（origin / kit dev）が
 * 実行時に返し、`<head>` の同期の script が App のモジュールより前にグローバルへ置く。版には焼き込まない。
 * ブラウザに届く値なので秘密を入れない（秘密は `secrets` に宣言して api / jobs から読む）。
 */
export declare function readPublicEnv(): Readonly<Record<string, string>>;
/** 型は Project の `@workspace/sdk` が `PublicEnv`（kit generate の生成物）で付け直す */
export declare const publicEnv: Readonly<Record<string, string | undefined>>;
