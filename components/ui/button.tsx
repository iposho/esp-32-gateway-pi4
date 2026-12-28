import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg text-base font-semibold leading-none outline-none select-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'bg-[var(--btn)] text-[var(--btn-fg)] no-underline hover:bg-[var(--btn-hover)]',
        outline:
          'border border-[var(--line-strong)] bg-transparent text-[var(--fg)] no-underline hover:bg-[var(--surface)]',
        secondary:
          'bg-[var(--surface)] text-[var(--fg)] no-underline hover:bg-[var(--surface-2)]',
        ghost:
          'bg-transparent text-[var(--fg)] no-underline hover:text-[var(--link-hover)]',
        destructive:
          'bg-transparent text-[var(--err)] no-underline hover:underline',
        link: 'min-h-11 bg-transparent px-0 text-[var(--link)] underline decoration-[color-mix(in_srgb,currentColor_32%,transparent)] underline-offset-[0.25em] hover:text-[var(--link-hover)]',
      },
      size: {
        default: 'min-h-11 px-5 text-base',
        sm: 'min-h-11 px-4 text-[15px]',
        lg: 'min-h-11 px-5 text-base',
        icon: 'size-11',
        'icon-sm': 'size-11',
        'icon-lg': 'size-11',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

function Button({
  className,
  variant = 'default',
  size = 'default',
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
