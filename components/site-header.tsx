'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'

const GITHUB_REPO = 'https://github.com/iposho/esp-32-gateway-pi4'

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Устройства', key: 'devices' },
  { href: '/dashboard/traffic', label: 'Трафик', key: 'traffic' },
] as const

/** Общая шапка: лендинг и панель используют один ритм и одни ссылки */
export function SiteHeader({
  variant,
  isLoggedIn = false,
}: {
  variant: 'public' | 'dashboard'
  isLoggedIn?: boolean
}) {
  const pathname = usePathname() ?? ''
  const router = useRouter()

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.replace('/')
    router.refresh()
  }

  return (
    <header>
      <div className="mx-auto flex w-full max-w-[1160px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-4 sm:px-12 sm:py-[22px]">
        <Link
          href={variant === 'dashboard' ? '/dashboard' : '/'}
          className="flex min-w-0 items-baseline gap-3 text-[var(--fg)] no-underline hover:text-[var(--fg)]"
          aria-label="ESP32 Gateway"
        >
          <strong className="whitespace-nowrap text-[19px] font-bold leading-none tracking-[-0.015em]">
            ESP32 Gateway
          </strong>
          <span className="hidden text-sm leading-none text-[var(--muted)] sm:inline">
            esp32.kuzyak.in
          </span>
        </Link>

        {variant === 'dashboard' ? (
          <nav className="flex flex-wrap items-center gap-x-4 text-sm sm:gap-x-[22px] sm:text-base">
            {NAV_ITEMS.map(({ href, label, key }) => {
              const active =
                key === 'devices'
                  ? pathname === '/dashboard' ||
                    pathname.startsWith('/dashboard/devices') ||
                    pathname.startsWith('/dashboard/birdfeeder')
                  : pathname.startsWith('/dashboard/traffic')
              return active ? (
                <span
                  key={href}
                  aria-current="page"
                  className="inline-flex min-h-11 items-center font-bold text-[var(--fg)]"
                >
                  {label}
                </span>
              ) : (
                <Link
                  key={href}
                  href={href}
                  className="inline-flex min-h-11 items-center"
                >
                  {label}
                </Link>
              )
            })}
            <button type="button" onClick={() => void logout()} className="link-action">
              Выход
            </button>
          </nav>
        ) : (
          <nav className="flex flex-wrap items-center gap-x-4 text-sm sm:gap-x-[22px] sm:text-base">
            <a
              href={GITHUB_REPO}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center"
            >
              GitHub
            </a>
            <Link
              href={isLoggedIn ? '/dashboard' : '/login'}
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
            >
              {isLoggedIn ? 'Панель' : 'Войти'}
            </Link>
          </nav>
        )}
      </div>
    </header>
  )
}

export function Container({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('mx-auto w-full max-w-[1160px] px-5 sm:px-12', className)}>
      {children}
    </div>
  )
}
