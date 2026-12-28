'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import useSWR from 'swr'
import { RefreshCw } from 'lucide-react'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { EventFeed } from '@/components/traffic/event-feed'
import { EventFilters } from '@/components/traffic/event-filters'
import { TrafficStatsBar } from '@/components/traffic/traffic-stats-bar'
import { createClient } from '@/lib/supabase/client'
import type { MqttEvent, MqttEventType } from '@/lib/mqtt-events'
import type { Device } from '@/lib/types'
import { cn } from '@/lib/utils'

const fetcher = (url: string) => fetch(url).then((r) => r.json())

const MAX_EVENTS = 500

type EventsResponse = { events: MqttEvent[] }
type StatsResponse = {
  total: number
  messages_per_minute: number
  by_type: Record<MqttEventType, number>
}
type DevicesResponse = { devices: Device[] }

function buildEventsUrl(filters: {
  deviceId: string
  eventType: MqttEventType | ''
  before?: string
}) {
  const params = new URLSearchParams({ limit: '100' })
  if (filters.deviceId) params.set('device_id', filters.deviceId)
  if (filters.eventType) params.set('event_type', filters.eventType)
  if (filters.before) params.set('before', filters.before)
  return `/api/mqtt/events?${params.toString()}`
}

export function TrafficDashboard() {
  const [deviceId, setDeviceId] = useState('')
  const [eventType, setEventType] = useState<MqttEventType | ''>('')
  const [topicSearch, setTopicSearch] = useState('')
  const [paused, setPaused] = useState(false)
  const [events, setEvents] = useState<MqttEvent[]>([])
  const [hasMore, setHasMore] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const seenIds = useRef(new Set<number>())

  const eventsUrl = buildEventsUrl({ deviceId, eventType })

  const {
    data: eventsData,
    error: eventsError,
    isLoading: eventsLoading,
    mutate: mutateEvents,
  } = useSWR<EventsResponse>(eventsUrl, fetcher, {
    refreshInterval: paused ? 0 : 2000,
    keepPreviousData: true,
  })

  const { data: statsData, isLoading: statsLoading } = useSWR<StatsResponse>(
    '/api/mqtt/stats',
    fetcher,
    { refreshInterval: paused ? 0 : 10000 },
  )

  const { data: devicesData } = useSWR<DevicesResponse>('/api/devices', fetcher, {
    refreshInterval: 30000,
  })

  const deviceOptions = useMemo(
    () => (devicesData?.devices ?? []).map((d) => d.device_id).sort(),
    [devicesData],
  )

  useEffect(() => {
    if (!eventsData?.events) return
    seenIds.current = new Set(eventsData.events.map((e) => e.id))
    setEvents(eventsData.events)
    setHasMore(eventsData.events.length >= 100)
    setUpdatedAt(new Date())
  }, [eventsData])

  useEffect(() => {
    if (paused) return

    const supabase = createClient()
    if (!supabase) return

    const channel = supabase
      .channel('mqtt_events_live')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'mqtt_events' },
        (payload) => {
          const row = payload.new as MqttEvent
          if (deviceId && row.device_id !== deviceId) return
          if (eventType && row.event_type !== eventType) return
          if (seenIds.current.has(row.id)) return
          seenIds.current.add(row.id)
          setEvents((prev) => [row, ...prev].slice(0, MAX_EVENTS))
          setUpdatedAt(new Date())
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [paused, deviceId, eventType])

  const loadMore = useCallback(async () => {
    if (loadingMore || events.length === 0) return
    const oldest = events[events.length - 1]?.created_at
    if (!oldest) return

    setLoadingMore(true)
    try {
      const url = buildEventsUrl({ deviceId, eventType, before: oldest })
      const res = await fetch(url)
      const data: EventsResponse = await res.json()
      const older = data.events ?? []
      setHasMore(older.length >= 100)
      setEvents((prev) => {
        const merged = [...prev]
        for (const e of older) {
          if (!seenIds.current.has(e.id)) {
            seenIds.current.add(e.id)
            merged.push(e)
          }
        }
        return merged.slice(0, MAX_EVENTS)
      })
    } finally {
      setLoadingMore(false)
    }
  }, [deviceId, eventType, events, loadingMore])

  const clearFilters = useCallback(() => {
    setDeviceId('')
    setEventType('')
    setTopicSearch('')
  }, [])

  const updatedTime = updatedAt?.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })

  return (
    <DashboardShell>
      <main className="mx-auto w-full max-w-[1160px] px-5 pb-12 pt-2 sm:px-12 sm:pt-3">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-7">
          <div>
            <h1 className="text-[31px] font-bold leading-[1.08] tracking-[-0.028em] sm:text-[44px] sm:leading-[1.06]">
              MQTT-трафик
            </h1>
            <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-[var(--muted)]">
              <span
                aria-hidden
                className={cn(
                  'size-2 rounded-full',
                  paused ? 'bg-[var(--faint)]' : 'bg-[var(--ok)]',
                )}
              />
              <span>Live-лента всех сообщений через Mosquitto</span>
              <span className="text-[var(--faint)]">·</span>
              <span>{paused ? 'пауза' : 'live'}</span>
              {updatedTime && (
                <>
                  <span className="text-[var(--faint)]">·</span>
                  <span>обновлено {updatedTime}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-[22px] gap-y-2 text-base">
            <button
              type="button"
              className="link-action"
              onClick={() => void mutateEvents()}
              aria-label="Обновить"
            >
              <RefreshCw
                className={cn('mr-1 size-3.5', eventsLoading && 'animate-spin')}
                aria-hidden
              />
              Обновить
            </button>
            <button
              type="button"
              className="link-action"
              onClick={() => setPaused((v) => !v)}
            >
              {paused ? 'Продолжить' : 'Пауза'}
            </button>
          </div>
        </div>

        <TrafficStatsBar stats={statsData ?? null} loading={statsLoading} />

        {eventsError && (
          <div
            role="alert"
            className="mt-7 rounded-lg bg-[var(--surface)] px-4 py-3.5 text-base text-[var(--err)]"
          >
            Не удалось загрузить события. Проверьте, что применена миграция{' '}
            <code className="font-mono text-sm">004_mqtt_events.sql</code>.
          </div>
        )}

        <div className="mb-2 mt-8">
          <EventFilters
            deviceId={deviceId}
            eventType={eventType}
            topicSearch={topicSearch}
            deviceOptions={deviceOptions}
            onDeviceChange={setDeviceId}
            onEventTypeChange={setEventType}
            onTopicSearchChange={setTopicSearch}
            onClearFilters={clearFilters}
          />
        </div>

        <EventFeed
          events={events}
          topicSearch={topicSearch}
          loading={eventsLoading}
          onDeviceClick={setDeviceId}
          onLoadMore={loadMore}
          hasMore={hasMore}
          loadingMore={loadingMore}
        />
      </main>
    </DashboardShell>
  )
}
