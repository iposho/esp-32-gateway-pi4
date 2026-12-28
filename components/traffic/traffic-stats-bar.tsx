'use client'

import { MQTT_EVENT_TYPES, EVENT_TYPE_LABELS, type MqttEventType } from '@/lib/mqtt-events'
import { Metric } from '@/components/ui/metric'

type TrafficStats = {
  total: number
  messages_per_minute: number
  by_type: Record<MqttEventType, number>
}

type TrafficStatsBarProps = {
  stats: TrafficStats | null
  loading?: boolean
}

export function TrafficStatsBar({ stats, loading }: TrafficStatsBarProps) {
  const format = (value: number | undefined, decimal?: boolean) => {
    if (loading) return '…'
    const v = value ?? 0
    return decimal ? v.toFixed(1) : v.toLocaleString('ru-RU')
  }

  return (
    <div>
      <div className="grid max-w-[520px] grid-cols-2 gap-x-7 gap-y-5">
        <Metric size="md" label="Сообщений за час" value={format(stats?.total)} />
        <Metric
          size="md"
          label="Сообщ/мин"
          value={format(stats?.messages_per_minute, true)}
        />
      </div>
      <div className="mt-6 grid grid-cols-3 gap-x-[18px] gap-y-5 sm:grid-cols-6">
        {MQTT_EVENT_TYPES.map((type) => (
          <Metric
            key={type}
            size="sm"
            label={EVENT_TYPE_LABELS[type]}
            value={format(stats?.by_type[type])}
          />
        ))}
      </div>
    </div>
  )
}
