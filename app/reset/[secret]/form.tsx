'use client'

import { useEffect, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { BrandLogo } from '@/components/brand-logo'
import { Button } from '@/components/ui/button'

export function RequestResetForm({ secret }: { secret: string }) {
  const [message, setMessage] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [wait, setWait] = useState(0)

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  async function send() {
    setLoading(true)
    setMessage(null)
    try {
      const res = await fetch('/api/auth/reset/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret }),
      })
      if (res.ok || res.status === 429) {
        setWait(60)
        setMessage(res.ok ? 'Письмо отправлено, проверьте почту.' : 'Письмо уже отправлено, повторить можно через минуту.')
      } else {
        setMessage('Не получилось отправить, попробуйте через минуту.')
      }
    } catch {
      setMessage('Сеть недоступна')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
      <div className="mx-auto flex min-h-screen w-full max-w-[1160px] flex-col items-center justify-center px-5 py-12 sm:px-12">
        <div className="w-full max-w-[380px]">
          <div className="mb-7 flex flex-col items-center gap-3 text-center">
            <BrandLogo size={44} />
            <div>
              <h1 className="text-[26px] font-bold leading-tight tracking-[-0.02em]">
                Сброс пароля
              </h1>
              <p className="mt-1 text-sm text-[var(--muted)]">ESP32 Gateway</p>
            </div>
          </div>

          <p className="mb-5 text-center text-base leading-relaxed text-[var(--muted)]">
            Ссылка для смены пароля придет на почту владельца.
          </p>

          <Button onClick={send} disabled={loading || wait > 0} className="w-full">
            {loading && <LoaderCircle className="size-4 animate-spin" />}
            {loading ? 'Отправляю…' : wait > 0 ? `Повторить через ${wait} с` : 'Отправить ссылку'}
          </Button>

          {message && (
            <p role="status" className="mt-4 text-center text-[15px] text-[var(--fg)]">
              {message}
            </p>
          )}
        </div>
      </div>
    </main>
  )
}
