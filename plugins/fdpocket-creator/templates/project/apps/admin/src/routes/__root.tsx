import {
  createRootRoute,
  Link,
  type LinkProps,
  Outlet,
  useMatchRoute,
} from "@tanstack/react-router"
import { useColorScheme, useSafeArea, useSession } from "@workspace/miniapp-sdk/react"
import { AppNavigation, AppNavLabel } from "@workspace/ui/components/app-nav"
import { AppShell } from "@workspace/ui/components/app-shell"
import { LayoutDashboard, type LucideIcon, Settings } from "lucide-react"
import { type Key, useI18n } from "../i18n"

// 管理画面の骨格はここで 1 回だけ作る（本文の幅・余白・左のナビ）。画面ごとに外枠を作り直さない。
// アプリ名のヘッダーは置かない（スーパーアプリの中では FDPocket が上に出す）。各画面の先頭は PageHeader（その画面の名前）。
export const Route = createRootRoute({ component: Root })

// ラベルは src/i18n.ts の辞書のキー（画面に日本語・英語を直接書かない）
type NavItem = { to: NonNullable<LinkProps["to"]>; labelKey: Key; icon: LucideIcon }

// よく使う順に主な行き先を並べる。詳細や編集は各画面の PageHeader から戻る。
// AppNavigation がスマホの「その他」と、広い画面でのグループ表示を組み立てる。
const NAV_GROUPS: { headingKey?: Key; items: NavItem[] }[] = [
  { items: [{ to: "/", labelKey: "nav.overview", icon: LayoutDashboard }] },
  { headingKey: "nav.section.manage", items: [{ to: "/settings", labelKey: "nav.settings", icon: Settings }] },
]

function Root() {
  const { t } = useI18n()
  const safeArea = useSafeArea()
  const colorScheme = useColorScheme()
  const session = useSession()
  const matchRoute = useMatchRoute()
  const groups = NAV_GROUPS.map(({ headingKey, items }) => ({
    id: headingKey ?? "main",
    heading: headingKey ? t(headingKey) : undefined,
    items: items.map(({ to, labelKey, icon }) => {
      const activeOptions = { exact: to === "/", includeSearch: false }
      return {
        id: to,
        active: !!matchRoute({ to, fuzzy: !activeOptions.exact, includeSearch: false }),
        link: (
          <Link to={to} activeOptions={activeOptions}>
            <AppNavLabel icon={icon}>{t(labelKey)}</AppNavLabel>
          </Link>
        ),
      }
    }),
  }))

  return (
    <AppShell
      width="wide"
      safeArea={safeArea}
      colorScheme={colorScheme}
      skipLabel={t("shell.skip")}
      nav={
        <AppNavigation
          label={t("nav.label")}
          moreLabel={t("nav.more")}
          closeLabel={t("common.close")}
          groups={groups}
          footer={
            <p className="hidden min-w-0 truncate px-3 py-2 text-sm text-sidebar-foreground lg:block">
              {session?.displayName || t("nav.guest")}
            </p>
          }
        />
      }
    >
      <Outlet />
    </AppShell>
  )
}
