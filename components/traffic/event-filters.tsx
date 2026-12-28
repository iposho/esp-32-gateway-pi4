'use client'

import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { MQTT_EVENT_TYPES, EVENT_TYPE_LABELS, type MqttEventType } from '@/lib/mqtt-events'
import { cn } from '@/lib/utils'

type EventFiltersProps = {
  deviceId: string
  eventType: MqttEventType | ''
  topicSearch: string
  deviceOptions: string[]
  onDeviceChange: (value: string) => void
  onEventTypeChange: (value: MqttEventType | '') => void
  onTopicSearchChange: (value: string) => void
  onClearFilters: () => void
}

const chipBase =
  'inline-flex min-h-11 items-center text-[15px] disabled:cursor-not-allowed disabled:opacity-50'
const chipActive = 'font-bold text-[var(--fg)] no-underline'
const chipIdle =
  'text-[var(--link)] underline decoration-[color-mix(in_srgb,currentColor_32%,transparent)] underline-offset-[0.25em] hover:text-[var(--link-hover)]'

export function EventFilters({
  deviceId,
  eventType,
  topicSearch,
  deviceOptions,
  onDeviceChange,
  onEventTypeChange,
  onTopicSearchChange,
  onClearFilters,
}: EventFiltersProps) {
  const hasFilters = Boolean(deviceId || eventType || topicSearch)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Select
          value={deviceId}
          onChange={(e) => onDeviceChange(e.target.value)}
          aria-label="Устройство"
          className="w-auto min-w-[200px] max-w-full"
        >
          <option value="">Все устройства</option>
          {deviceOptions.map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </Select>

        <div className="relative w-full max-w-[280px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted)]"
            aria-hidden
          />
          <Input
            value={topicSearch}
            onChange={(e) => onTopicSearchChange(e.target.value)}
            placeholder="Поиск по topic…"
            aria-label="Поиск по topic"
            className="pl-9"
          />
        </div>

        {hasFilters && (
          <button type="button" onClick={onClearFilters} className="link-action text-[15px]">
            Сбросить
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-[18px] gap-y-0">
        <FilterChip
          label="Все"
          active={!eventType}
          onClick={() => onEventTypeChange('')}
        />
        {MQTT_EVENT_TYPES.map((type) => (
          <FilterChip
            key={type}
            label={EVENT_TYPE_LABELS[type]}
            active={eventType === type}
            onClick={() => onEventTypeChange(eventType === type ? '' : type)}
          />
        ))}
      </div>
    </div>
  )
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(chipBase, active ? chipActive : chipIdle)}
    >
      {label}
    </button>
  )
}
