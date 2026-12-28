'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
import { ArrowLeft, LoaderCircle } from 'lucide-react'
import { BrandLogo } from '@/components/brand-logo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    if (!supabase) return
    supabase.auth.getUser().then(({ data }) => {
      if (data?.user) {
        router.replace('/dashboard')
      }
    })
  }, [router])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setError(data.error ?? 'Ошибка входа')
        return
      }
      window.location.assign('/dashboard')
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
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 self-start text-[15px]"
        >
          <ArrowLeft className="size-[15px]" aria-hidden />
          На главную
        </Link>

        <div className="flex flex-1 flex-col items-center justify-start py-8 sm:justify-center sm:py-16">
          <div className="w-full max-w-[380px]">
            <div className="mb-7 flex flex-col items-center gap-3 text-center">
              <BrandLogo size={44} />
              <div>
                <h1 className="text-[26px] font-bold leading-tight tracking-[-0.02em]">
                  ESP32 Gateway
                </h1>
                <p className="mt-1 text-sm text-[var(--muted)]">esp32.kuzyak.in</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="email" className="text-[15px] font-semibold">
                  Email
                </label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (error) setError(null)
                  }}
                  required
                  autoFocus
                  placeholder="admin@example.com"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="password" className="text-[15px] font-semibold">
                  Пароль
                </label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (error) setError(null)
                  }}
                  required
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

              <Button type="submit" disabled={loading} className="mt-1.5 w-full">
                {loading && <LoaderCircle className="size-4 animate-spin" />}
                {loading ? 'Проверка…' : 'Войти'}
              </Button>
            </form>

            <p className="mt-4 text-center text-sm text-[var(--muted)]">
              Авторизация через Supabase Auth
            </p>
          </div>
        </div>
      </div>
    </main>
  )
}
