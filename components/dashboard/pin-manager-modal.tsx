'use client'

import { useState, useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import type { Telemetry } from '@/lib/types'

type LogEntry = {
  id: string
  time: Date
  type: 'send' | 'recv' | 'error'
  msg: string
}

export function PinManagerModal({
  isOpen,
  onClose,
  onSend,
  isSending,
  latestTelemetry,
}: {
  isOpen: boolean
  onClose: () => void
  onSend: (payload: Record<string, unknown>) => Promise<void>
  isSending: boolean
  latestTelemetry?: Telemetry | null
}) {
  const [pin, setPin] = useState('')
  const [action, setAction] = useState<'mode' | 'read' | 'write'>('read')
  const [mode, setMode] = useState<'INPUT' | 'OUTPUT' | 'INPUT_PULLUP'>('INPUT')
  const [writeVal, setWriteVal] = useState('1')
  const [logs, setLogs] = useState<LogEntry[]>([])

  const lastTeleId = useRef<number | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // Scroll to bottom when logs change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [logs])

  // Watch telemetry for pin responses
  useEffect(() => {
    if (!isOpen || !latestTelemetry) return
    if (latestTelemetry.id === lastTeleId.current) return
    lastTeleId.current = latestTelemetry.id

    const payload = latestTelemetry.payload as Record<string, any>

    // Catch anything related to pins
    const pinKeys = Object.keys(payload).filter(k => k.startsWith('pin_') || k === 'pin_error' || k === 'pin_status')
    if (pinKeys.length > 0) {
      const msg = pinKeys.map(k => `${k}: ${payload[k]}`).join(', ')
      setLogs(prev => [...prev, { id: Date.now().toString(), time: new Date(), type: payload.pin_error ? 'error' : 'recv', msg: `<- ${msg}` }])
    }
  }, [latestTelemetry, isOpen])

  if (!isOpen) return null

  const handleSend = async () => {
    const pinNum = parseInt(pin, 10)
    if (isNaN(pinNum)) return

    let payload: Record<string, unknown> = {}
    if (action === 'mode') {
      payload = { action: 'pin_mode', pin: pinNum, mode }
    } else if (action === 'read') {
      payload = { action: 'pin_read', pin: pinNum }
    } else if (action === 'write') {
      payload = { action: 'pin_write', pin: pinNum, value: parseInt(writeVal, 10) }
    }

    const msg = `-> ${JSON.stringify(payload)}`
    setLogs(prev => [...prev, { id: Date.now().toString(), time: new Date(), type: 'send', msg }])

    try {
      await onSend(payload)
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e)
      setLogs(prev => [...prev, { id: Date.now().toString(), time: new Date(), type: 'error', msg: `Ошибка: ${message}` }])
    }
  }

  const formatTime = (d: Date) => d.toLocaleTimeString('ru-RU', { hour12: false, hour: '2-digit', minute:'2-digit', second:'2-digit' })

  const actionTab = (value: 'read' | 'write' | 'mode', label: string) => (
    <button
      type="button"
      className={
        action === value
          ? 'min-h-11 rounded-md bg-[var(--surface-2)] px-2 text-[15px] font-semibold text-[var(--fg)]'
          : 'min-h-11 rounded-md px-2 text-[15px] text-[var(--muted)] hover:text-[var(--fg)]'
      }
      aria-pressed={action === value}
      onClick={() => setAction(value)}
      disabled={isSending}
    >
      {label}
    </button>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Пины GPIO"
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[var(--line-strong)] bg-[var(--bg)]"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
          <div>
            <h3 className="text-[21px] font-bold leading-tight tracking-[-0.012em]">Пины GPIO</h3>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Быстрые команды и журнал ответов устройства
            </p>
          </div>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={onClose}
            disabled={isSending}
            aria-label="Закрыть"
            title="Закрыть"
          >
            <X />
          </Button>
        </div>

        <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto px-4 pb-4 sm:grid-cols-[1fr_1.1fr] sm:px-5 sm:pb-5">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pin-number" className="text-sm font-semibold">
                Пин GPIO
              </label>
              <Input
                id="pin-number"
                type="number"
                placeholder="Например: 2, 4, 32"
                value={pin}
                onChange={e => setPin(e.target.value)}
                disabled={isSending}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold">Действие</span>
              <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--line-strong)] p-1">
                {actionTab('read', 'Чтение')}
                {actionTab('write', 'Запись')}
                {actionTab('mode', 'Режим')}
              </div>
            </div>

            {action === 'mode' && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pin-mode" className="text-sm font-semibold">
                  Режим пина
                </label>
                <Select
                  id="pin-mode"
                  value={mode}
                  onChange={e => setMode(e.target.value as 'INPUT' | 'OUTPUT' | 'INPUT_PULLUP')}
                  disabled={isSending}
                >
                  <option value="INPUT">INPUT</option>
                  <option value="INPUT_PULLUP">INPUT_PULLUP</option>
                  <option value="OUTPUT">OUTPUT</option>
                </Select>
              </div>
            )}

            {action === 'write' && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pin-value" className="text-sm font-semibold">
                  Значение
                </label>
                <Input
                  id="pin-value"
                  type="number"
                  placeholder="0, 1 или 0-255"
                  value={writeVal}
                  onChange={e => setWriteVal(e.target.value)}
                  disabled={isSending}
                />
                <p className="text-sm leading-snug text-[var(--muted)]">
                  0 = LOW, 1 = HIGH, 0-255 = PWM.
                </p>
              </div>
            )}

            <div>
              <p className="mb-1.5 text-sm font-semibold">Payload</p>
              <code className="block break-all rounded-lg bg-[var(--code-bg)] p-3 font-mono text-[13px] leading-5 text-[var(--fg)]">
                {action === 'mode'
                  ? JSON.stringify({ action: 'pin_mode', pin: pin ? Number(pin) : 0, mode })
                  : action === 'write'
                    ? JSON.stringify({ action: 'pin_write', pin: pin ? Number(pin) : 0, value: Number(writeVal) })
                    : JSON.stringify({ action: 'pin_read', pin: pin ? Number(pin) : 0 })}
              </code>
            </div>
          </div>

          <div className="flex min-h-[16rem] flex-col overflow-hidden rounded-lg bg-[var(--code-bg)] p-3">
            <div className="mb-2 shrink-0 text-sm font-semibold text-[var(--muted)]">Журнал</div>
            <div
              ref={scrollRef}
              className="flex-1 space-y-1 overflow-y-auto font-mono text-[13px] leading-relaxed"
            >
              {logs.length === 0 ? (
                <div className="flex h-full items-center justify-center text-[var(--faint)]">
                  Ожидание команд…
                </div>
              ) : (
                logs.map((log) => (
                  <div key={log.id} className="flex gap-2">
                    <span className="shrink-0 text-[var(--muted)]">[{formatTime(log.time)}]</span>
                    <span
                      className={
                        log.type === 'send'
                          ? 'break-all text-[var(--link)]'
                          : log.type === 'error'
                            ? 'break-all text-[var(--err)]'
                            : 'break-all text-[var(--ok)]'
                      }
                    >
                      {log.msg}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 px-4 pb-4 sm:flex-row sm:justify-end sm:px-5 sm:pb-5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSending}
            className="link-action justify-center text-base"
          >
            Закрыть
          </button>
          <Button onClick={handleSend} disabled={!pin || isSending}>
            {isSending ? 'Отправка…' : action === 'read' ? 'Прочитать' : 'Отправить'}
          </Button>
        </div>
      </div>
    </div>
  )
}
