'use client'

import { SiteHeader } from '@/components/site-header'

type DashboardShellProps = {
  children: React.ReactNode
  actions?: React.ReactNode
}

export function DashboardShell({ children, actions }: DashboardShellProps) {
  return (
    <div className="min-h-screen">
      <SiteHeader variant="dashboard" />
      {actions ? (
        <div className="mx-auto hidden w-full max-w-[1160px] px-5 sm:block sm:px-12">
          {actions}
        </div>
      ) : null}
      {children}
    </div>
  )
}
