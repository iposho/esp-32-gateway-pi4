'use client'

import { useCallback } from 'react'
import useSWR from 'swr'
import { useRouter, useParams } from 'next/navigation'
import { RefreshCw, WifiOff } from 'lucide-react'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { Button } from '@/components/ui/button'
import { DeviceDetailView } from '@/components/dashboard/device-detail-view'
import { useCommandPolling } from './use-command-polling'
import type { Device, Telemetry } from '@/lib/types'

type DeviceWithLatest = Device & { latest: Telemetry | null }

const fetcher = (url: string) => fetch(url).then((r) => r.json())

export function DeviceDetailPage() {
  const router = useRouter()
  const params = useParams<{ deviceId: string }>()
  const deviceId = decodeURIComponent(params?.deviceId ?? '')
  const key = deviceId ? `/api/devices/${encodeURIComponent(deviceId)}` : null

  const { refreshInterval, sendCommand } = useCommandPolling(key)
  const { data, error, isLoading, mutate } = useSWR<{ device: DeviceWithLatest }>(
    key,
    fetcher,
    { refreshInterval, keepPreviousData: true },
  )

  const device = data?.device

  const deleteDevice = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/devices/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d.error ?? 'Ошибка при удалении')
      }
      router.replace('/dashboard')
    },
    [router],
  )

  const renameDevice = useCallback(
    async (id: string, name: string) => {
      const res = await fetch(`/api/devices/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d.error ?? 'Ошибка переименования')
      }
      await mutate(
        (current) =>
          current?.device ? { device: { ...current.device, name } } : current,
        { revalidate: true },
      )
    },
    [mutate],
  )

  return (
    <DashboardShell>
      <main className="mx-auto w-full max-w-[760px] px-5 pb-12 pt-2 sm:px-12 sm:pt-3">
        {error && (
          <div
            role="alert"
            className="mb-8 flex items-start gap-2.5 rounded-lg bg-[var(--surface)] px-4 py-3.5 text-base text-[var(--err)]"
          >
            <WifiOff className="mt-0.5 size-[18px] shrink-0" aria-hidden />
            Не удалось загрузить устройство. Проверьте подключение к серверу.
          </div>
        )}

        {isLoading && !device ? (
          <div className="flex flex-col items-center justify-center gap-3 py-20">
            <RefreshCw className="size-5 animate-spin text-[var(--muted)]" aria-hidden />
            <span className="text-[15px] text-[var(--muted)]">Загружаем…</span>
          </div>
        ) : device ? (
          <DeviceDetailView
            device={device}
            onCommand={sendCommand}
            onDelete={deleteDevice}
            onRename={renameDevice}
          />
        ) : (
          !isLoading && (
            <div className="py-16 text-center">
              <h1 className="text-xl font-bold tracking-[-0.012em]">Устройство не найдено</h1>
              <p className="mt-2 text-base text-[var(--muted)]">
                Возможно, его удалили.
              </p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => router.push('/dashboard')}
              >
                К списку устройств
              </Button>
            </div>
          )
        )}
      </main>
    </DashboardShell>
  )
}
