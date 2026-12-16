import { cn } from 'cn'
import { EllipsisIcon, type LucideIcon } from 'lucide-react'
import { Slot } from 'radix-ui'
import { Fragment, type ComponentProps, type ReactElement, type ReactNode } from 'react'
import { Separator } from './separator'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from './sheet'

/**
 * アプリの主な行き先（2〜5 個）。1 つの `<nav>` が幅で形を変える（`$app-ui` §0。Material の
 * ナビゲーションバー → レール、Apple のタブバー → サイドバーと同じ切り替え）:
 * - スマホ幅（`md` 未満）: 画面の下に固定したタブバー（アイコン + 短いラベル）。ホームバーの余白も取る
 * - `md`〜`lg`: 左のレール（アイコンの下にラベル）
 * - `lg` 以上: 左のサイドバー（アイコンとラベルを横に）
 *
 * `AppShell` の `nav` に渡す。行き先が 1 つなら作らない。
 *
 * **行き先が 6 個以上のとき**（管理画面・業務システム）: スマホ幅の下のタブは 5 枠まで。主な 4 つを `AppNavItem`、
 * 残りを `AppNavItem secondary`（スマホ幅では隠れ、レール・サイドバーには出る）にし、同じ行き先を `AppNavMore`
 * の中に `AppNavMoreItem` で並べる（スマホ幅の「その他」。押すと下からシートが開く）。
 * サイドバー（`lg` 以上）には `AppNavSection` で節の見出し、`AppNavHeader` でアプリの名前、`AppNavFooter` でアカウントなどを置ける。
 * この 3 つはスマホ幅では出ない（アプリ名は FDPocket が上に出す。アカウントは画面の中から開く）。
 * 項目は `AppNavItem asChild` に TanStack Router の `<Link>` を入れる（今いる行き先に Link が `aria-current="page"` を付ける）。
 * 選択中はブランド色と太字で示す（灰色の濃さの差だけでは暗い画面で見分けられない）。
 * 詳細の画面（`/contacts/$id`）でも元のタブが選択中に見えるよう、行き先はそれぞれのパス（`/contacts`）に置く。
 */
function AppNav({ className, ...props }: ComponentProps<'nav'>) {
  return (
    <nav
      data-slot="app-nav"
      className={cn(
        'fixed inset-x-0 bottom-0 z-10 flex border-t border-sidebar-border bg-sidebar px-1 pr-[max(0.25rem,var(--safe-right))] pb-[var(--safe-bottom)] pl-[max(0.25rem,var(--safe-left))] text-sidebar-foreground',
        'md:sticky md:top-0 md:h-dvh md:w-24 md:shrink-0 md:flex-col md:gap-1 md:overflow-y-auto md:overscroll-y-contain md:border-t-0 md:border-r md:pt-[calc(0.75rem+var(--safe-top))] md:pr-2 md:pb-[max(0.75rem,var(--safe-bottom))] md:pl-[max(0.5rem,var(--safe-left))]',
        'lg:w-60 lg:pr-3 lg:pl-[max(0.75rem,var(--safe-left))]',
        className
      )}
      {...props}
    />
  )
}

const ITEM_CLASS = cn(
  'group/nav-link flex min-h-(--bottom-nav-h) min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-1 text-center text-xs leading-none font-medium text-sidebar-foreground outline-none transition-colors hover:bg-sidebar-accent/60 focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-inset aria-[current]:font-semibold aria-[current]:text-sidebar-primary [&_svg]:size-5 [&_svg]:shrink-0',
  'md:min-h-14 md:flex-none md:px-1 lg:min-h-11 lg:flex-row lg:justify-start lg:gap-2.5 lg:px-3 lg:text-left lg:text-sm lg:aria-[current]:bg-sidebar-accent lg:aria-[current]:text-sidebar-accent-foreground',
  'desk:lg:min-h-9 desk:lg:[&_svg]:size-4'
)

/** Icon and label shared by each destination in the bar, rail, sidebar and overflow sheet. */
function AppNavLabel({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <>
      <span className="flex shrink-0 items-center justify-center rounded-full group-data-[slot=app-nav-item]/nav-link:max-lg:h-7 group-data-[slot=app-nav-item]/nav-link:max-lg:w-10 group-data-[slot=app-nav-more]/nav-link:h-7 group-data-[slot=app-nav-more]/nav-link:w-10 group-aria-[current]/nav-link:bg-sidebar-accent group-aria-[current]/nav-link:text-sidebar-accent-foreground lg:group-aria-[current]/nav-link:bg-transparent">
        <Icon aria-hidden />
      </span>
      <span className="min-w-0 [overflow-wrap:anywhere] group-data-[slot=app-nav-item]/nav-link:line-clamp-2 group-data-[slot=app-nav-more]/nav-link:line-clamp-2">{children}</span>
    </>
  )
}

/**
 * 行き先 1 つ。中にアイコン（lucide、`aria-hidden`）とラベルの文字を入れる（アイコンだけにしない）。
 * hover の色はマウスのある端末だけに付く（Tailwind 4 の `hover:` は `@media (hover: hover)` の中）。
 */
function AppNavItem({
  asChild = false,
  active,
  secondary = false,
  className,
  ...props
}: ComponentProps<'a'> & {
  asChild?: boolean
  active?: boolean
  /** スマホ幅の下のタブには出さない行き先（`AppNavMore` に同じものを入れる）。レール・サイドバーには出る */
  secondary?: boolean
}) {
  const Comp = asChild ? Slot.Root : 'a'
  return (
    <Comp
      data-slot="app-nav-item"
      aria-current={active ? 'page' : undefined}
      className={cn(ITEM_CLASS, secondary && 'max-md:hidden', className)}
      {...props}
    />
  )
}

/** サイドバー（`lg` 以上）の節の見出し。レール（`md`）では細い区切り線になる。スマホ幅では出ない */
function AppNavSection({ className, children, ...props }: ComponentProps<'div'>) {
  return (
    <div data-slot="app-nav-section" className={cn('hidden md:block', className)} {...props}>
      <Separator className="mx-2 my-1 w-auto lg:hidden" />
      <p className="hidden px-3 pt-4 pb-1 text-xs font-medium text-muted-foreground lg:block">
        {children}
      </p>
    </div>
  )
}

/**
 * ナビの先頭（アプリの名前・ロゴ）。`md` 以上だけ出る。レール（`md`）にはアイコンだけが入る幅なので、
 * 文字は `<span className="hidden lg:inline">` に入れる。スマホ幅では出さない（アプリ名は FDPocket が上に出す）。
 */
function AppNavHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="app-nav-header"
      className={cn(
        'hidden md:flex md:min-h-12 md:items-center md:justify-center md:gap-2 md:px-1 md:pb-2 lg:justify-start lg:px-3',
        className
      )}
      {...props}
    />
  )
}

/** ナビの下端（今のアカウント・設定への入口など）。`lg` 以上だけ出て、いちばん下に寄る */
function AppNavFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="app-nav-footer"
      className={cn(
        'hidden md:mt-auto md:flex-col md:gap-1 md:border-t md:pt-2 lg:flex [&_svg]:size-5',
        className
      )}
      {...props}
    />
  )
}

/**
 * スマホ幅の下のタブの最後の 1 枠「その他」。`secondary` の行き先を、押すと下から開くシートに並べる。
 * レール・サイドバーでは出ない（そこには全部の行き先が並ぶ）。
 * `active` は、今いる画面が「その他」の中にあるとき（タブを選択中の色にする）。
 */
function AppNavMore({
  label,
  closeLabel,
  active,
  icon,
  className,
  children,
}: {
  label: string
  /** シートの閉じるボタンの読み上げの文言（辞書の t で渡す） */
  closeLabel: string
  active?: boolean
  icon?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <button
          type="button"
          data-slot="app-nav-more"
          aria-current={active ? 'true' : undefined}
          className={cn(ITEM_CLASS, 'md:hidden', className)}
        >
          {icon ? <>{icon}{label}</> : <AppNavLabel icon={EllipsisIcon}>{label}</AppNavLabel>}
        </button>
      </SheetTrigger>
      <SheetContent closeLabel={closeLabel} aria-describedby={undefined}>
        <SheetHeader>
          <SheetTitle>{label}</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col">{children}</div>
      </SheetContent>
    </Sheet>
  )
}

/** `AppNavMore` のシートの中の行き先 1 つ（アイコン + ラベルの横並びの行。44px 以上。押すとシートが閉じる） */
function AppNavMoreItem({
  asChild = false,
  className,
  ...props
}: ComponentProps<'a'> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'a'
  return (
    // 行き先を選んだらシートを閉じる（リンクの移動だけではシートが開いたままになる）
    <SheetClose asChild>
      <Comp
        data-slot="app-nav-more-item"
        className={cn(
          'flex min-h-12 items-center gap-3 rounded-lg px-3 text-base text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current]:bg-accent aria-[current]:font-semibold aria-[current]:text-accent-foreground [&_svg]:size-5 [&_svg]:shrink-0',
          className
        )}
        {...props}
      />
    </SheetClose>
  )
}

type AppNavigationGroup = {
  id: string
  heading?: string
  items: { id: string; link: ReactElement; active?: boolean }[]
}

/** Render a single destination list in each layout. Group headings are shown in the sidebar. */
function AppNavigation({
  label,
  moreLabel,
  closeLabel,
  groups,
  footer,
}: {
  label: string
  moreLabel: string
  closeLabel: string
  groups: AppNavigationGroup[]
  footer?: ReactNode
}) {
  const items = groups.flatMap((group) => group.items)
  if (items.length < 2) return null

  const more = items.length > 5 ? items.slice(4) : []
  const overflow = new Set(more.map((item) => item.id))
  return (
    <AppNav aria-label={label}>
      {groups.map(({ id, heading, items: groupItems }) => (
        <Fragment key={id}>
          {heading ? <AppNavSection>{heading}</AppNavSection> : null}
          {groupItems.map((item) => (
            <AppNavItem key={item.id} active={item.active} secondary={overflow.has(item.id)} asChild>
              {item.link}
            </AppNavItem>
          ))}
        </Fragment>
      ))}
      {more.length > 0 ? (
        <AppNavMore label={moreLabel} closeLabel={closeLabel} active={more.some((item) => item.active)}>
          {more.map((item) => (
            <AppNavMoreItem key={item.id} aria-current={item.active ? 'page' : undefined} asChild>
              {item.link}
            </AppNavMoreItem>
          ))}
        </AppNavMore>
      ) : null}
      {footer ? <AppNavFooter>{footer}</AppNavFooter> : null}
    </AppNav>
  )
}

export {
  AppNav,
  AppNavigation,
  AppNavLabel,
  AppNavFooter,
  AppNavHeader,
  AppNavItem,
  AppNavMore,
  AppNavMoreItem,
  AppNavSection,
}
