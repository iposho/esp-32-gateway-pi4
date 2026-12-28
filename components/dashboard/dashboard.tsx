'use client'

import { useCallback, useState } from 'react'
import useSWR from 'swr'
import { RefreshCw, WifiOff } from 'lucide-react'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { Button } from '@/components/ui/button'
import { DeviceGrid } from './device-grid'
import { useCommandPolling } from './use-command-polling'
import { sortDevices } from '@/lib/device-order'
import type { Device, Telemetry } from '@/lib/types'

type DeviceWithLatest = Device & { latest: Telemetry | null }

const fetcher = (url: string) => fetch(url).then((r) => r.json())
const DEVICES_KEY = '/api/devices'

export function Dashboard() {
  const { refreshInterval, sendCommand } = useCommandPolling(DEVICES_KEY)
  const { data, error, isLoading, mutate } = useSWR<{ devices: DeviceWithLatest[] }>(
    DEVICES_KEY,
    fetcher,
    { refreshInterval, keepPreviousData: true },
  )
  const [isReordering, setIsReordering] = useState(false)

  const devices = sortDevices(data?.devices ?? [])
  const online = devices.filter((d) => d.is_online).length

  const reorderDevices = useCallback(
    async (deviceIds: string[]) => {
      await mutate(
        (current) => {
          if (!current) return current
          const byId = new Map(current.devices.map((d) => [d.device_id, d]))
          const ordered: DeviceWithLatest[] = []
          deviceIds.forEach((id, index) => {
            const device = byId.get(id)
            if (device) {
              ordered.push({ ...device, metadata: { ...device.metadata, sort_order: index } })
            }
          })
          for (const device of current.devices) {
            if (!deviceIds.includes(device.device_id)) ordered.push(device)
          }
          return { devices: ordered }
        },
        { revalidate: false },
      )

      const res = await fetch('/api/devices/order', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceIds }),
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d.error ?? 'Ошибка сохранения порядка')
      }

      await mutate()
    },
    [mutate],
  )

  return (
    <DashboardShell>
      <main className="mx-auto w-full max-w-[1160px] px-5 pb-12 pt-2 sm:px-12 sm:pt-3">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-5 sm:mb-9">
          <div>
            <h1 className="text-[31px] font-bold leading-[1.08] tracking-[-0.028em] sm:text-[44px] sm:leading-[1.06]">
              Устройства
            </h1>
            {devices.length > 0 && (
              <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-[var(--muted)]">
                <span
                  aria-hidden
                  className={
                    online > 0
                      ? 'size-2 rounded-full bg-[var(--ok)]'
                      : 'size-2 rounded-full bg-[var(--faint)]'
                  }
                />
                <span className={online > 0 ? 'font-semibold text-[var(--ok)]' : 'font-medium text-[var(--muted)]'}>
                  {online === devices.length
                    ? `Все ${devices.length} в сети`
                    : `${online} из ${devices.length} в сети`}
                </span>
                <span className="text-[var(--faint)]">·</span>
                <span>обновление каждые 3 с</span>
              </p>
            )}
          </div>

          {devices.length > 1 && (
            <Button
              variant="link"
              size="sm"
              className="text-[15px]"
              onClick={() => setIsReordering((v) => !v)}
            >
              {isReordering ? 'Готово' : 'Изменить порядок'}
            </Button>
          )}
        </div>

        {isReordering && (
          <p className="mb-7 text-base text-[var(--muted)]">
            Стрелками на карточках поменяйте порядок устройств. Он сохраняется сразу.
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="mb-8 flex items-start gap-2.5 rounded-lg bg-[var(--surface)] px-4 py-3.5 text-base text-[var(--err)]"
          >
            <WifiOff className="mt-0.5 size-[18px] shrink-0" aria-hidden />
            Не удалось загрузить устройства. Проверьте подключение к серверу.
          </div>
        )}

        {isLoading && devices.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-20">
            <RefreshCw className="size-5 animate-spin text-[var(--muted)]" aria-hidden />
            <span className="text-[15px] text-[var(--muted)]">Загружаем устройства…</span>
          </div>
        ) : devices.length === 0 ? (
          <div className="py-16 text-center">
            <h2 className="text-xl font-bold tracking-[-0.012em]">Устройств пока нет</h2>
            <p className="mx-auto mt-2 max-w-sm text-base leading-relaxed text-[var(--muted)]">
              Включите ESP32 — как только оно подключится к сети, устройство
              появится здесь автоматически.
            </p>
          </div>
        ) : (
          <DeviceGrid
            devices={devices}
            onCommand={sendCommand}
            onReorder={reorderDevices}
            isReordering={isReordering}
          />
        )}
      </main>
    </DashboardShell>
  )
}
