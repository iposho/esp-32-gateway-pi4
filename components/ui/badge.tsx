import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-[0.06em]',
  {
    variants: {
      variant: {
        default: 'text-[var(--fg)]',
        secondary: 'text-[var(--muted)]',
        outline: 'text-[var(--link)]',
        online: 'text-[var(--ok)]',
        offline: 'text-[var(--err)]',
        stale: 'text-[var(--warn)]',
        command: 'text-[var(--warn)]',
        out: 'text-[var(--out)]',
        faint: 'text-[var(--faint)]',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}

/** Статус словами: точка + подпись */
function StatusBadge({
  tone = 'muted',
  children,
  className,
}: {
  tone?: 'ok' | 'warn' | 'err' | 'muted'
  children: React.ReactNode
  className?: string
}) {
  const dot =
    tone === 'ok'
      ? 'bg-[var(--ok)]'
      : tone === 'warn'
        ? 'bg-[var(--warn)]'
        : tone === 'err'
          ? 'bg-[var(--err)]'
          : 'bg-[var(--faint)]'
  const text =
    tone === 'ok'
      ? 'text-[var(--ok)]'
      : tone === 'warn'
        ? 'text-[var(--warn)]'
        : tone === 'err'
          ? 'text-[var(--err)]'
          : 'text-[var(--muted)]'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-sm font-semibold',
        text,
        className,
      )}
    >
      <span aria-hidden className={cn('size-2 shrink-0 rounded-full', dot)} />
      {children}
    </span>
  )
}

export { Badge, badgeVariants, StatusBadge }
