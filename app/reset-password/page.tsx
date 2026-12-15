'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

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
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-base">Новый пароль</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <Input type="password" autoComplete="new-password" placeholder="Новый пароль" minLength={10} required value={password} onChange={(e) => setPassword(e.target.value)} />
            <Input type="password" autoComplete="new-password" placeholder="Ещё раз" minLength={10} required value={repeat} onChange={(e) => setRepeat(e.target.value)} />
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={loading}>{loading ? 'Сохраняю…' : 'Сохранить'}</Button>
          </form>
        </CardContent>
      </Card>
    </main>
  )
}
