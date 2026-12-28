'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Container, SiteHeader } from '@/components/site-header'
import { buttonVariants } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'

const GITHUB_REPO = 'https://github.com/iposho/esp-32-gateway-pi4'

const TOC = [
  { id: 'stack', label: 'Стек' },
  { id: 'architecture', label: 'Архитектура' },
  { id: 'mqtt', label: 'MQTT-топики' },
  { id: 'ota', label: 'OTA-обновления' },
  { id: 'start', label: 'Быстрый старт' },
] as const

const STACK_ROWS = [
  ['Next.js 16 (TS)', 'Админка: вход, дашборд, команды, OTA'],
  ['Mosquitto', 'MQTT-брокер (ESP32 ↔ бэкенд)'],
  ['Node-RED', 'Подписка на MQTT → запись в Supabase'],
  ['Telegram-бот', 'Резервное управление через MQTT'],
  ['Supabase', 'БД: устройства, телеметрия, аудит команд'],
] as const

const SCHEME_STEPS = [
  ['ESP32', 'публикует статус и телеметрию'],
  ['Mosquitto', 'MQTT-брокер'],
  ['Node-RED', 'пишет данные в Supabase'],
  ['Supabase', 'устройства, телеметрия, события'],
  ['Панель', 'читает БД и шлет команды'],
] as const

const MQTT_ROWS = [
  ['devices/<id>/status', 'ESP32 →', '{"status":"online"}'],
  ['devices/<id>/telemetry', 'ESP32 →', '{"uptime":123,"rssi":-60}'],
  ['devices/<id>/capabilities', 'ESP32 →', 'retained JSON с командами'],
  ['devices/<id>/command', '→ ESP32', '{"action":"led","value":true}'],
] as const

function InlineCode({ children }: { children: ReactNode }) {
  return (
    <code
      className="whitespace-nowrap rounded-[5px] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[0.84em] text-[var(--fg)]"
      translate="no"
    >
      {children}
    </code>
  )
}

function CodeBlock({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto whitespace-pre rounded-lg bg-[var(--code-bg)] p-4 font-mono text-[13px] leading-[1.55] text-[var(--fg)] sm:px-5 sm:py-[18px] sm:text-sm">
      <code translate="no">{children}</code>
    </pre>
  )
}

function Section({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="mt-10 sm:mt-14">
      <h2
        id={id}
        className="mb-3 text-2xl font-bold leading-[1.12] tracking-[-0.02em] sm:text-[30px]"
      >
        {title}
      </h2>
      {children}
    </section>
  )
}

function Table({
  headers,
  children,
  minWidth = '34rem',
}: {
  headers: string[]
  children: ReactNode
  minWidth?: string
}) {
  return (
    <div className="overflow-x-auto">
      <table
        className="w-full border-collapse text-left text-[15px] leading-snug sm:text-[17px]"
        style={{ minWidth }}
      >
        <thead>
          <tr>
            {headers.map((head) => (
              <th
                key={head}
                className="border-b border-[var(--line)] pb-2.5 pr-5 text-sm font-semibold text-[var(--muted)]"
              >
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export function LandingPage() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    if (!supabase) return
    supabase.auth.getUser().then(({ data }) => {
      if (data?.user) setIsLoggedIn(true)
    })
  }, [])

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
      <SiteHeader variant="public" isLoggedIn={isLoggedIn} />

      <Container className="flex gap-14 pb-16 pt-1 sm:pt-5">
        <nav aria-label="Разделы документации" className="hidden w-[190px] shrink-0 lg:block">
          <div className="sticky top-8">
            <p className="mb-3 text-[13px] font-semibold uppercase tracking-[0.04em] text-[var(--muted)]">
              На странице
            </p>
            <ul className="flex flex-col gap-2.5 text-[15px]">
              {TOC.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="text-[var(--muted)] no-underline hover:text-[var(--link-hover)]"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <main id="content" className="min-w-0 max-w-[760px] flex-1">
          <h1 className="text-[31px] font-bold leading-[1.08] tracking-[-0.028em] sm:text-[44px] sm:leading-[1.06]">
            Шлюз управления ESP32 на Raspberry Pi
          </h1>
          <p className="mt-4 max-w-[62ch] text-[17px] leading-[1.42] sm:mt-[18px] sm:text-xl sm:leading-[1.38]">
            Self-hosted панель управления ESP32-устройствами через MQTT, с
            real-time визуализацией статуса и отправкой команд.
            Разворачивается одним <InlineCode>docker compose</InlineCode> на
            Raspberry Pi.
          </p>

          <div className="mt-5 flex flex-wrap gap-x-[18px] gap-y-1 text-[15px] text-[var(--muted)]">
            <span>Self-hosted</span>
            <span>MQTT</span>
            <span>Raspberry Pi</span>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-[22px] gap-y-2">
            <Link
              href={isLoggedIn ? '/dashboard' : '/login'}
              className={buttonVariants({ variant: 'default' })}
            >
              {isLoggedIn ? 'Перейти в панель' : 'Открыть панель'}
            </Link>
            <a href={GITHUB_REPO} target="_blank" rel="noopener noreferrer">
              GitHub →
            </a>
          </div>

          <Section id="stack" title="Стек">
            <Table headers={['Компонент', 'Роль']}>
              {STACK_ROWS.map(([name, role]) => (
                <tr key={name}>
                  <td className="py-3 pr-5 align-top font-semibold">{name}</td>
                  <td className="py-3 pr-5 align-top text-[var(--muted)]">{role}</td>
                </tr>
              ))}
            </Table>
          </Section>

          <Section id="architecture" title="Архитектура">
            <div className="my-5 grid grid-cols-2 gap-[18px] sm:my-[22px] sm:grid-cols-5">
              {SCHEME_STEPS.map(([name, note]) => (
                <div
                  key={name}
                  className="relative border-t-2 border-[var(--line-strong)] pt-3"
                >
                  <span
                    aria-hidden
                    className="absolute -top-[5px] left-0 size-2 rounded-full bg-[var(--btn)]"
                  />
                  <span className="block text-[17px] font-semibold tracking-[-0.01em]">
                    {name}
                  </span>
                  <span className="mt-1 block text-sm leading-snug text-[var(--muted)]">
                    {note}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-[17px] leading-[1.42] sm:text-xl sm:leading-[1.38]">
              ESP32 публикует <InlineCode>status</InlineCode> и{' '}
              <InlineCode>telemetry</InlineCode> в MQTT. Node-RED пишет данные в
              Supabase через PostgREST. Админка читает БД и публикует команды в{' '}
              <InlineCode>devices/&lt;id&gt;/command</InlineCode>. Telegram-бот —
              резервный пульт без доступа к Supabase.
            </p>
          </Section>

          <Section id="mqtt" title="MQTT-топики">
            <p className="mb-3 text-[17px] leading-[1.42] sm:text-xl sm:leading-[1.38]">
              Каждое устройство использует свой{' '}
              <InlineCode>deviceId</InlineCode>:
            </p>
            <Table headers={['Топик', 'Направление', 'Payload']}>
              {MQTT_ROWS.map(([topic, dir, payload]) => (
                <tr key={topic}>
                  <td className="py-3 pr-5 align-top">
                    <span className="font-mono text-sm">{topic}</span>
                  </td>
                  <td className="py-3 pr-5 align-top text-[var(--muted)]">{dir}</td>
                  <td className="py-3 pr-5 align-top">
                    <span className="font-mono text-sm">{payload}</span>
                  </td>
                </tr>
              ))}
            </Table>
          </Section>

          <Section id="ota" title="OTA-обновления">
            <p className="mb-4 text-[17px] leading-[1.42] sm:text-xl sm:leading-[1.38]">
              В панели нажмите <strong>OTA</strong>, выберите{' '}
              <InlineCode>.bin</InlineCode> файл. Сервер отправит устройству
              команду:
            </p>
            <CodeBlock>{`{"action":"ota","url":"https://esp32.kuzyak.in/api/firmware/esp32-livingroom_1234567890.bin"}`}</CodeBlock>
            <p className="mb-4 mt-5 text-[17px] leading-[1.42] sm:text-xl sm:leading-[1.38]">
              Устройство публикует прогресс в телеметрию (по умолчанию включено
              для новых):
            </p>
            <CodeBlock>{`{"ota":"downloading","progress":40}`}</CodeBlock>
            <p className="mt-4 text-[15px] leading-snug text-[var(--muted)]">
              На карточке устройства появляется прогресс-бар. Статусы:{' '}
              <InlineCode>downloading</InlineCode>,{' '}
              <InlineCode>writing</InlineCode>,{' '}
              <InlineCode>success</InlineCode>,{' '}
              <InlineCode>failed</InlineCode>.
            </p>
          </Section>

          <Section id="start" title="Быстрый старт">
            <ol className="list-decimal space-y-2 pl-[22px] text-[16px] leading-[1.5] sm:text-[18px]">
              <li>
                Применить <InlineCode>scripts/001_schema.sql</InlineCode> в
                Supabase
              </li>
              <li>
                Заполнить <InlineCode>.env</InlineCode> и выполнить{' '}
                <InlineCode>docker compose up -d</InlineCode>
              </li>
              <li>
                Импортировать{' '}
                <InlineCode>node-red/flows.example.json</InlineCode>
              </li>
              <li>
                Прошить ESP32 примером из{' '}
                <InlineCode>firmware/esp32-example.ino</InlineCode>
              </li>
              <li>
                <Link href="/login">Войти в панель управления</Link>
              </li>
            </ol>
          </Section>

          <footer className="mt-14 pb-10 pt-0 text-[15px] text-[var(--muted)]">
            <a
              href={GITHUB_REPO}
              target="_blank"
              rel="noopener noreferrer"
              translate="no"
            >
              iposho/esp-32-gateway-pi4
            </a>{' '}
            <span className="px-1 text-[var(--faint)]">·</span>{' '}
            <Link href="/login">esp32.kuzyak.in</Link>
          </footer>
        </main>
      </Container>
    </div>
  )
}
