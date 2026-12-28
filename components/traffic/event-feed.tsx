'use client'

import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { EVENT_TYPE_LABELS, type MqttEvent, type MqttEventType } from '@/lib/mqtt-events'
import { cn } from '@/lib/utils'

type EventFeedProps = {
  events: MqttEvent[]
  topicSearch: string
  loading?: boolean
  onDeviceClick: (deviceId: string) => void
  onLoadMore?: () => void
  hasMore?: boolean
  loadingMore?: boolean
}

const TYPE_VARIANT: Record<
  MqttEventType,
  'online' | 'secondary' | 'outline' | 'command' | 'out' | 'faint'
> = {
  status: 'online',
  telemetry: 'secondary',
  capabilities: 'outline',
  command: 'command',
  out: 'out',
  other: 'faint',
}

const COLLAPSE_THRESHOLD = 4096

export function EventFeed({
  events,
  topicSearch,
  loading,
  onDeviceClick,
  onLoadMore,
  hasMore,
  loadingMore,
}: EventFeedProps) {
  const filtered = useMemo(() => {
    const q = topicSearch.trim().toLowerCase()
    if (!q) return events
    return events.filter((e) => e.topic.toLowerCase().includes(q))
  }, [events, topicSearch])

  if (loading && events.length === 0) {
    return (
      <div className="py-16 text-center text-base text-[var(--muted)]">
        Загрузка событий…
      </div>
    )
  }

  if (filtered.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="text-base font-semibold text-[var(--fg)]">Событий пока нет</p>
        <p className="mx-auto mt-1 max-w-md text-base text-[var(--muted)]">
          Когда через Mosquitto пройдет MQTT-сообщение, Node-RED запишет его в audit log.
        </p>
      </div>
    )
  }

  return (
    <div>
      {filtered.map((event) => (
        <EventRow key={event.id} event={event} onDeviceClick={onDeviceClick} />
      ))}
      {hasMore && onLoadMore && (
        <div className="flex justify-center py-5">
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loadingMore}
            className="link-action text-base"
          >
            {loadingMore ? 'Загрузка…' : 'Загрузить еще'}
          </button>
        </div>
      )}
    </div>
  )
}

function EventRow({
  event,
  onDeviceClick,
}: {
  event: MqttEvent
  onDeviceClick: (deviceId: string) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const large = event.payload_size > COLLAPSE_THRESHOLD
  const showPayload = !large || expanded
  const payloadText = JSON.stringify(event.payload, null, 2)
  const time = new Date(event.created_at).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })

  return (
    <article className="py-4 sm:py-[18px]">
      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-[15px]">
        <Badge variant={TYPE_VARIANT[event.event_type] ?? 'secondary'}>
          {EVENT_TYPE_LABELS[event.event_type]}
        </Badge>
        {event.device_id && (
          <button
            type="button"
            onClick={() => onDeviceClick(event.device_id!)}
            className="link-action font-mono text-sm"
          >
            {event.device_id}
          </button>
        )}
        <code className="min-w-0 flex-1 basis-[200px] break-words font-mono text-sm text-[var(--muted)]">
          {event.topic}
        </code>
        {event.payload_size > 0 && (
          <span className="shrink-0 text-[13px] tabular-nums text-[var(--faint)]">
            {formatBytes(event.payload_size)}
          </span>
        )}
        <span className="shrink-0 text-sm tabular-nums text-[var(--muted)] sm:ml-auto">
          {time}
        </span>
      </div>

      <div className="mt-2.5">
        {large && !expanded ? (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="link-action text-sm"
          >
            Payload {formatBytes(event.payload_size)} — развернуть
          </button>
        ) : (
          <>
            {large && (
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="link-action mb-1.5 text-sm"
              >
                Свернуть
              </button>
            )}
            {showPayload && (
              <pre
                className={cn(
                  'overflow-x-auto whitespace-pre rounded-lg bg-[var(--code-bg)] px-4 py-3 font-mono text-[13px] leading-[1.55] text-[var(--fg)]',
                  large && 'max-h-96',
                )}
              >
                {payloadText}
              </pre>
            )}
          </>
        )}
      </div>
    </article>
  )
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(1)} KB`
  return `${(kb / 1024).toFixed(1)} MB`
}
