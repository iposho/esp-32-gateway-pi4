import * as React from 'react'
import { cn } from '@/lib/utils'

const VALUE_SIZE = {
  sm: 'text-2xl',
  card: 'text-[27px]',
  md: 'text-[30px]',
  lg: 'text-[36px]',
} as const

/** Показатель: подпись, число с единицей, примечание */
export function Metric({
  label,
  value,
  note,
  size = 'md',
  muted = false,
  className,
}: {
  label: React.ReactNode
  value: React.ReactNode
  note?: React.ReactNode
  size?: keyof typeof VALUE_SIZE
  muted?: boolean
  className?: string
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <span className="block text-sm leading-snug text-[var(--muted)]">{label}</span>
      <span
        className={cn(
          'mt-1 block break-words font-semibold leading-[1.05] tracking-[-0.025em] tabular-nums',
          muted ? 'text-[var(--muted)]' : 'text-[var(--fg)]',
          VALUE_SIZE[size],
        )}
      >
        {value}
      </span>
      {note ? (
        <span className="mt-1 block text-[13px] leading-snug text-[var(--muted)]">
          {note}
        </span>
      ) : null}
    </div>
  )
}
