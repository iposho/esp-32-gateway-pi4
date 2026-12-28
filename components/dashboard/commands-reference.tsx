'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { COMMAND_REFERENCE, MQTT_TOPICS } from '@/lib/commands'

export function CommandsReference() {
  const [open, setOpen] = useState(false)

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="link-action gap-2 text-base"
      >
        Справочник MQTT и команд
        <ChevronDown
          className={`size-4 shrink-0 text-[var(--muted)] transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>

      {open && (
        <div className="mt-3 flex flex-col gap-6">
          <section>
            <h3 className="mb-2 text-sm font-semibold text-[var(--muted)]">
              Топики
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[32rem] border-collapse text-left text-[15px]">
                <thead>
                  <tr>
                    <th className="border-b border-[var(--line)] pb-2 pr-4 text-sm font-semibold text-[var(--muted)]">Топик</th>
                    <th className="border-b border-[var(--line)] pb-2 pr-4 text-sm font-semibold text-[var(--muted)]">Направление</th>
                    <th className="border-b border-[var(--line)] pb-2 text-sm font-semibold text-[var(--muted)]">Пример payload</th>
                  </tr>
                </thead>
                <tbody>
                  {MQTT_TOPICS.map((row) => (
                    <tr key={row.topic}>
                      <td className="py-2 pr-4 align-top font-mono text-sm">{row.topic}</td>
                      <td className="py-2 pr-4 align-top text-sm text-[var(--muted)]">{row.direction}</td>
                      <td className="py-2 align-top">
                        <code className="rounded-[5px] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[13px]">
                          {row.payload}
                        </code>
                        <p className="mt-1 text-sm text-[var(--muted)]">{row.note}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold text-[var(--muted)]">
              Команды (action)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[28rem] border-collapse text-left text-[15px]">
                <thead>
                  <tr>
                    <th className="border-b border-[var(--line)] pb-2 pr-4 text-sm font-semibold text-[var(--muted)]">action</th>
                    <th className="border-b border-[var(--line)] pb-2 pr-4 text-sm font-semibold text-[var(--muted)]">Название</th>
                    <th className="border-b border-[var(--line)] pb-2 pr-4 text-sm font-semibold text-[var(--muted)]">JSON</th>
                    <th className="border-b border-[var(--line)] pb-2 text-sm font-semibold text-[var(--muted)]">Описание</th>
                  </tr>
                </thead>
                <tbody>
                  {COMMAND_REFERENCE.map((cmd) => (
                    <tr key={cmd.action}>
                      <td className="py-2 pr-4 align-top font-mono text-sm">{cmd.action}</td>
                      <td className="py-2 pr-4 align-top text-sm">{cmd.title}</td>
                      <td className="py-2 pr-4 align-top">
                        <code className="rounded-[5px] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[13px]">
                          {cmd.payload}
                        </code>
                      </td>
                      <td className="py-2 align-top text-sm text-[var(--muted)]">{cmd.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
              Админка публикует в{' '}
              <code className="rounded-[5px] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[13px]">
                devices/&lt;device_id&gt;/command
              </code>
              . Своя прошивка должна подписаться на этот топик и разбирать поле{' '}
              <code className="rounded-[5px] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[13px]">
                action
              </code>
              .
            </p>
          </section>
        </div>
      )}
    </div>
  )
}
