/// <reference path="./globals.d.ts" />
// Project の SDK（sdk.md §3.0）。編集しない。zenstack/ は kit generate の生成物。
import { createClient, publicEnv as platformPublicEnv } from "@workspace/miniapp-sdk"
import type { PublicEnv } from "./env"
import { schema, type SchemaType } from "./zenstack/schema"

export { schema }
export { apiPath } from "@workspace/miniapp-sdk"
export type { PublicEnv, SchemaType }
export type * from "./zenstack/models"

/** この App（ビルドした App の slug）の client。Project・App・環境の境界はトークンが持つ */
export const client = createClient<SchemaType>({
  projectId: __PROJECT_ID__,
  app: __APP_SLUG__,
})
export type { MasterData, SamplePlan, SeedContext, SeedOperation, SeedPlan, TestIdentity } from "@workspace/miniapp-sdk"

/**
 * 公開変数（infra/project.yaml の variables。値は画面の「環境変数」で環境ごとに入れる）。
 * ブラウザに届くので秘密を入れない。宣言していない名前・未設定の値は undefined
 */
export const publicEnv = platformPublicEnv as Readonly<PublicEnv>
