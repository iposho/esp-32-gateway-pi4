import * as React from 'react'
import { cn } from '@/lib/utils'

/** Нативный select в плоском стиле направления A */
function Select({ className, ...props }: React.ComponentProps<'select'>) {
  return (
    <select
      data-slot="select"
      className={cn(
        'select-chevron h-11 w-full min-w-0 cursor-pointer rounded-md border border-[var(--line-strong)] bg-[var(--bg)] pl-3 text-base text-[var(--fg)] transition-colors',
        'focus-visible:border-[var(--link)] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[color-mix(in_srgb,var(--link)_18%,transparent)]',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

export { Select }
