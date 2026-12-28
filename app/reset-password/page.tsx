'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, LoaderCircle } from 'lucide-react'
import { BrandLogo } from '@/components/brand-logo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export default function ResetPasswordPage() {
  const token = useRef<string | null>(null)
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const found = new URLSearchParams(window.location.hash.slice(1)).get('access_token')
    if (found) {
      token.current = found
      window.history.replaceState(null, '', window.location.pathname)
    }
  }, [])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!token.current) return setError('Ссылка недействительна. Запросите новую.')
    if (password !== repeat) return setError('Пароли не совпадают')
    setLoading(true)
    try {
      const res = await fetch('/api/auth/reset/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token.current, password }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        return setError(data.error ?? 'Не получилось сменить пароль')
      }
      window.location.assign('/login')
    } catch {
      setError('Сеть недоступна')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
      <div className="mx-auto flex min-h-screen w-full max-w-[1160px] flex-col px-5 pb-12 pt-5 sm:px-12 sm:pt-7">
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center gap-1.5 self-start text-[15px]"
        >
          <ArrowLeft className="size-[15px]" aria-hidden />
          Ко входу
        </Link>

        <div className="flex flex-1 flex-col items-center justify-start py-8 sm:justify-center sm:py-16">
          <div className="w-full max-w-[380px]">
            <div className="mb-7 flex flex-col items-center gap-3 text-center">
              <BrandLogo size={44} />
              <div>
                <h1 className="text-[26px] font-bold leading-tight tracking-[-0.02em]">
                  Новый пароль
                </h1>
                <p className="mt-1 text-sm text-[var(--muted)]">ESP32 Gateway</p>
              </div>
            </div>

            <form onSubmit={submit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="new-password" className="text-[15px] font-semibold">
                  Новый пароль
                </label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Не короче 10 символов"
                  minLength={10}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="repeat-password" className="text-[15px] font-semibold">
                  Еще раз
                </label>
                <Input
                  id="repeat-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Повторите пароль"
                  minLength={10}
                  required
                  value={repeat}
                  onChange={(e) => setRepeat(e.target.value)}
                />
              </div>
              {error && (
                <p
                  role="alert"
                  className="rounded-md bg-[var(--surface)] px-3 py-2 text-sm text-[var(--err)]"
                >
                  {error}
                </p>
              )}
              <Button type="submit" disabled={loading} className="w-full">
                {loading && <LoaderCircle className="size-4 animate-spin" />}
                {loading ? 'Сохраняю…' : 'Сохранить'}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </main>
  )
}
