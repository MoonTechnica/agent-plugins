import { cn } from 'cn'
import type { LucideIcon } from 'lucide-react'
import type * as React from 'react'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from './empty'

/**
 * 何も無いときの表示。「何も無い」ことと、**次にすること**（`action`）をセットで出す。
 * 空の一覧に文字だけを置かない。
 */
function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
}) {
  return (
    <Empty data-slot="empty-state" className={cn('flex-none border border-solid bg-card py-10', className)}>
      <EmptyHeader>
        {Icon ? (
          <EmptyMedia variant="icon" className="mb-0 size-11">
            <Icon aria-hidden className="size-5" />
          </EmptyMedia>
        ) : null}
        <EmptyTitle className="text-base">{title}</EmptyTitle>
        {description ? <EmptyDescription>{description}</EmptyDescription> : null}
      </EmptyHeader>
      {action ? <EmptyContent>{action}</EmptyContent> : null}
    </Empty>
  )
}

export { EmptyState }
