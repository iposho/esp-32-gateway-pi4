'use client'

import { cn } from '@/lib/utils'

/** Переключатель вкл/выкл (role="switch"). Область нажатия 44 px. */
export function Switch({
  checked,
  onCheckedChange,
  disabled,
  className,
  ...props
}: {
  checked: boolean
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
  className?: string
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'>) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onCheckedChange?.(!checked)
      }}
      className={cn(
        'relative inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg outline-none disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]',
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          'relative block h-[26px] w-11 rounded-full transition-colors',
          checked ? 'bg-[var(--btn)]' : 'bg-[var(--line-strong)]',
        )}
      >
        <span
          className={cn(
            'absolute top-[3px] block size-5 rounded-full bg-white transition-[left]',
            checked ? 'left-[21px]' : 'left-[3px]',
          )}
        />
      </span>
    </button>
  )
}
