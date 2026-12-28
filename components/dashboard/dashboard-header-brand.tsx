'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const DASHBOARD_HOME = '/dashboard'

/** Логотип в шапке — всегда ссылка на главную (список устройств) */
export function DashboardHeaderBrand() {
  const pathname = usePathname()

  return (
    <Link
      href={DASHBOARD_HOME}
      aria-label="ESP32 Gateway — к списку устройств"
      aria-current={pathname === DASHBOARD_HOME ? 'page' : undefined}
      className="flex min-h-11 min-w-0 shrink-0 items-center gap-3 text-[var(--fg)] no-underline hover:text-[var(--fg)]"
    >
      <strong className="whitespace-nowrap text-[19px] font-bold tracking-[-0.015em]">
        ESP32 Gateway
      </strong>
    </Link>
  )
}
