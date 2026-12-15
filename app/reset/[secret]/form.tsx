'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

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
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-base">Сброс пароля</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">Ссылка для смены пароля придёт на почту владельца.</p>
          <Button onClick={send} disabled={loading || wait > 0}>
            {loading ? 'Отправляю…' : wait > 0 ? `Повторить через ${wait} с` : 'Отправить ссылку'}
          </Button>
          {message && <p role="status" className="text-sm">{message}</p>}
        </CardContent>
      </Card>
    </main>
  )
}
