'use client'

import Link from 'next/link'
import { ArrowDown, ArrowUp, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Metric } from '@/components/ui/metric'
import { DeviceStatusBar } from './device-status-bar'
import {
  DeviceControls,
  getUserCommands,
  type SendCommand,
} from './device-controls'
import { getDashboardMetrics, hasCameraMetrics } from '@/lib/metrics'
import type { Device, Telemetry } from '@/lib/types'
import { cn } from '@/lib/utils'

type DeviceWithLatest = Device & { latest: Telemetry | null }

/**
 * Карточка устройства на главной: название, статус словами, главные
 * показания и переключатели. Вся карточка — ссылка на страницу устройства;
 * технические детали (ID, IP, прошивка, OTA, удаление) живут там.
 */
export function DeviceCard({
  device,
  onCommand,
  reorder,
}: {
  device: DeviceWithLatest
  onCommand: SendCommand
  /** Режим «Изменить порядок»: вместо перехода — стрелки вверх/вниз */
  reorder?: {
    canMoveUp: boolean
    canMoveDown: boolean
    disabled: boolean
    onMove: (direction: -1 | 1) => void
  }
}) {
  const online = device.is_online
  const payload = device.latest?.payload ?? {}
  const detailHref = `/dashboard/devices/${encodeURIComponent(device.device_id)}`

  // Состояние переключателей видно по самим переключателям — не дублируем в показаниях
  const toggleActions = new Set(
    getUserCommands(device)
      .filter((c) => c.type === 'toggle')
      .slice(0, 3)
      .map((c) => c.action),
  )
  const metrics = getDashboardMetrics(device.metadata, payload).filter(
    (m) =>
      !toggleActions.has(m.def.key) && m.value !== undefined && m.value !== null,
  )
  const hasPhoto = hasCameraMetrics(payload) && Boolean(payload.last_photo_url)

  return (
    <article
      className={cn(
        'relative flex min-w-0 flex-col gap-4',
        !online && 'text-[var(--muted)]',
      )}
    >
      {!reorder && (
        <Link
          href={detailHref}
          className="absolute inset-0 z-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--link)]"
          aria-label={`Открыть «${device.name}»`}
        />
      )}

      <div className="pointer-events-none relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            className={cn(
              'truncate text-[24px] font-bold leading-[1.1] tracking-[-0.022em] sm:text-[28px]',
              online ? 'text-[var(--fg)]' : 'text-[var(--muted)]',
            )}
          >
            {device.name}
          </h2>
          <DeviceStatusBar
            className="mt-1"
            online={online}
            lastSeen={device.last_seen}
            payload={payload}
          />
        </div>
        {reorder && (
          <div className="pointer-events-auto relative z-10 flex shrink-0 gap-1">
            <Button
              variant="outline"
              size="icon-sm"
              disabled={!reorder.canMoveUp || reorder.disabled}
              onClick={() => reorder.onMove(-1)}
              aria-label={`Поднять «${device.name}» выше`}
            >
              <ArrowUp />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={!reorder.canMoveDown || reorder.disabled}
              onClick={() => reorder.onMove(1)}
              aria-label={`Опустить «${device.name}» ниже`}
            >
              <ArrowDown />
            </Button>
          </div>
        )}
      </div>

      {hasPhoto && (
        <div className="pointer-events-none relative overflow-hidden rounded-[10px] bg-[var(--surface)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/devices/${encodeURIComponent(device.device_id)}/camera?t=${device.latest?.created_at ?? ""}`}
            alt={`Последний снимок «${device.name}»`}
            width={640}
            height={360}
            className="aspect-video w-full object-cover"
            loading="lazy"
          />
        </div>
      )}

      {metrics.length > 0 && (
        <div className="pointer-events-none relative grid grid-cols-2 gap-x-6 gap-y-4">
          {metrics.map((metric) => (
            <Metric
              key={metric.def.key}
              size="card"
              muted={!online}
              label={metric.label}
              value={metric.formatted}
            />
          ))}
        </div>
      )}

      <div className="pointer-events-none relative z-10 mt-auto">
        {online ? (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            {!reorder && (
              <div className="pointer-events-auto">
                <DeviceControls device={device} onCommand={onCommand} variant="card" />
              </div>
            )}
            {!reorder && (
              <Link
                href={detailHref}
                className="pointer-events-auto relative z-10 ml-auto inline-flex min-h-11 items-center gap-1 text-[15px]"
              >
                Открыть
                <ChevronRight className="size-3.5" aria-hidden />
              </Link>
            )}
          </div>
        ) : (
          <p className="text-[15px] leading-snug text-[var(--muted)]">
            Устройство не на связи — управление недоступно. Последние показания
            сохранены.
          </p>
        )}
      </div>
    </article>
  )
}
