import { NextResponse } from 'next/server'
import { getServiceClient } from '@/lib/supabase/server'
import {
  isDeviceActive,
  type Device,
  type MetricDef,
  type Telemetry,
} from '@/lib/types'

export const dynamic = 'force-dynamic'

/** Сколько последних строк телеметрии смотреть, чтобы найти свежую по каждому устройству */
const TELEMETRY_LIMIT = 200
/** Метрик на карточку, если устройство не задало `dashboard.max_items` */
const DEFAULT_MAX_METRICS = 4

type MetricValue = string | number | boolean

type SummaryMetric = {
  key: string
  label: string
  unit: string | null
  format: string | null
  value: MetricValue
}

function scalar(value: unknown): MetricValue | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'boolean') return value
  // Длинные строки (data-URL кадров, JSON) на карточку не нужны
  if (typeof value === 'string' && value.length <= 80) return value
  return null
}

function readMetric(def: MetricDef, payload: Record<string, unknown>): SummaryMetric | null {
  for (const key of [def.key, ...(def.keys ?? [])]) {
    const value = scalar(payload[key])
    if (value !== null) {
      return {
        key: def.key,
        label: def.label ?? def.key,
        unit: def.unit ?? null,
        format: def.format ?? null,
        value,
      }
    }
  }
  return null
}

/** Метрики карточки: явный `dashboard.summary`, иначе определения с `dashboard: true` */
function pickMetrics(device: Device, payload: Record<string, unknown> | null): SummaryMetric[] {
  if (!payload) return []
  const defs = (device.metadata.metrics ?? []).filter((m) => !m.hidden)
  const config = device.metadata.dashboard
  const summary = config?.summary
  const selected = summary?.length
    ? summary
        .map((key) => defs.find((m) => m.key === key))
        .filter((m): m is MetricDef => Boolean(m))
    : defs
        .filter((m) => m.dashboard)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const max = config?.max_items ?? DEFAULT_MAX_METRICS

  return selected
    .map((def) => readMetric(def, payload))
    .filter((m): m is SummaryMetric => m !== null)
    .slice(0, max)
}

/**
 * Сводка по устройствам для внешнего сайта (админка kuzyak.in). Доступ по Bearer-токену
 * камеры: маршрут перечислен в `isCameraRoute`. Отдаёт только безопасный минимум —
 * имя, онлайн, время последнего сигнала и несколько метрик карточки, без сырой телеметрии.
 */
export async function GET() {
  let supabase
  try {
    supabase = getServiceClient()
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message, devices: [] }, { status: 503 })
  }

  const { data: devices, error } = await supabase
    .from('devices')
    .select('*')
    .order('name', { ascending: true })

  if (error) {
    return NextResponse.json({ error: error.message, devices: [] }, { status: 500 })
  }

  const list = (devices ?? []) as Device[]
  const latest: Record<string, Telemetry> = {}

  if (list.length) {
    const { data: tele } = await supabase
      .from('telemetry')
      .select('*')
      .in('device_id', list.map((d) => d.device_id))
      .order('created_at', { ascending: false })
      .limit(TELEMETRY_LIMIT)

    for (const row of (tele ?? []) as Telemetry[]) {
      if (!latest[row.device_id]) latest[row.device_id] = row
    }
  }

  const result = list.map((d) => {
    const row = latest[d.device_id] ?? null
    return {
      deviceId: d.device_id,
      name: d.name,
      description: d.description,
      isOnline: isDeviceActive(d.last_seen, row?.created_at ?? null),
      lastSeen: d.last_seen,
      telemetryAt: row?.created_at ?? null,
      metrics: pickMetrics(d, row?.payload ?? null),
    }
  })

  return NextResponse.json({ devices: result })
}
