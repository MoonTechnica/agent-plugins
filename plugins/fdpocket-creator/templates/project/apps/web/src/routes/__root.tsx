import { createRootRoute, Link, type LinkProps, Outlet, useMatchRoute } from "@tanstack/react-router"
import { useColorScheme, useSafeArea } from "@workspace/miniapp-sdk/react"
import { AppNavigation, AppNavLabel } from "@workspace/ui/components/app-nav"
import { AppShell } from "@workspace/ui/components/app-shell"
import { ListTodo, type LucideIcon } from "lucide-react"
import { type Key, useI18n } from "../i18n"

export const Route = createRootRoute({ component: Root })

// よく使う順に主な行き先を並べる。詳細や編集は各画面の PageHeader から戻る。
// AppNavigation が 1 件なら省略し、6 件以上ならスマホで先頭 4 件と「その他」に分ける。
const NAV_ITEMS: { to: NonNullable<LinkProps["to"]>; labelKey: Key; icon: LucideIcon }[] = [
  { to: "/", labelKey: "tasks.title", icon: ListTodo },
]

function Root() {
  const { t } = useI18n()
  const safeArea = useSafeArea()
  const colorScheme = useColorScheme()
  const matchRoute = useMatchRoute()
  const items = NAV_ITEMS.map(({ to, labelKey, icon }) => {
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
  })

  return (
    <AppShell
      safeArea={safeArea}
      colorScheme={colorScheme}
      skipLabel={t("shell.skip")}
      nav={
        <AppNavigation
          label={t("nav.label")}
          moreLabel={t("nav.more")}
          closeLabel={t("common.close")}
          groups={[{ id: "main", items }]}
        />
      }
    >
      <Outlet />
    </AppShell>
  )
}
