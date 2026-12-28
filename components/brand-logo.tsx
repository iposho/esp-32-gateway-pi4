import { cn } from '@/lib/utils'

type BrandLogoProps = {
  size?: number
  className?: string
}

/** Знак E32: плоский квадрат с моноширинной литерой (направление A) */
export function BrandLogo({ size = 44, className }: BrandLogoProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-[10px] bg-[var(--fg)] font-mono text-[15px] font-bold leading-none tracking-[-0.04em] text-[var(--bg)]',
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}
    >
      E32
    </span>
  )
}
