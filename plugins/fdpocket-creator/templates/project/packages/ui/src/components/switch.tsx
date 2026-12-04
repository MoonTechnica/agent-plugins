import { cn } from 'cn'
import { Switch as SwitchPrimitive } from 'radix-ui'
import type * as React from 'react'

/**
 * 見た目の溝は高さ 28px。押せる範囲（ボタン本体）は指で押す幅で 44px（`$app-ui` §0。`kit shot` の `smallTargets` が
 * 測るのはボタン本体の大きさ）。溝は `before:` で描くので、色は `data-[state]` に合わせて溝に付ける。
 */
function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'peer relative inline-flex h-11 w-12 shrink-0 items-center rounded-full outline-none before:absolute before:inset-x-0 before:top-1/2 before:h-7 before:-translate-y-1/2 before:rounded-full before:transition-colors focus-visible:before:ring-3 focus-visible:before:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 desk:h-7 data-[state=checked]:before:bg-primary data-[state=unchecked]:before:bg-input',
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none relative ml-0.5 block size-6 rounded-full bg-background shadow-sm transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0 motion-reduce:transition-none"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
