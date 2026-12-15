import { NextResponse, type NextRequest } from 'next/server'

const invalid = () =>
  NextResponse.json({ error: 'Ссылка недействительна или устарела' }, { status: 401 })

function isEmailLinkSession(token: string): boolean {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
    return Array.isArray(payload.amr) &&
      payload.amr.some((m: { method?: string }) => m.method === 'otp' || m.method === 'recovery')
  } catch {
    return false
  }
}

export async function POST(req: NextRequest) {
  const email = process.env.RESET_EMAIL
  const body = await req.json().catch(() => null)
  const token = body?.token
  const password = body?.password
  if (!email || typeof token !== 'string' || !isEmailLinkSession(token)) return invalid()
  if (typeof password !== 'string' || password.length < 10) {
    return NextResponse.json({ error: 'Пароль должен быть не короче 10 символов' }, { status: 400 })
  }

  const url = `${process.env.SUPABASE_URL}/auth/v1`
  const headers = {
    apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  }
  try {
    // Подпись и срок токена проверяет GoTrue.
    const who = await fetch(`${url}/user`, { headers, signal: AbortSignal.timeout(10000) })
    if (!who.ok || (await who.json()).email !== email) return invalid()

    const update = await fetch(`${url}/user`, {
      method: 'PUT', headers, body: JSON.stringify({ password }), signal: AbortSignal.timeout(10000),
    })
    if (!update.ok) {
      const data = await update.json().catch(() => ({}))
      if (data.error_code === 'same_password') {
        return NextResponse.json({ error: 'Новый пароль совпадает со старым' }, { status: 400 })
      }
      console.error('[Auth] password update failed:', update.status, data.error_code)
      return NextResponse.json({ error: 'Не получилось сменить пароль' }, { status: 502 })
    }

    const logout = await fetch(`${url}/logout?scope=global`, {
      method: 'POST', headers, signal: AbortSignal.timeout(10000),
    })
    if (!logout.ok) console.error('[Auth] global logout after reset failed:', logout.status)
  } catch (error) {
    console.error('[Auth] password reset failed:', error)
    return NextResponse.json({ error: 'Сервис авторизации недоступен' }, { status: 503 })
  }
  return NextResponse.json({ ok: true })
}
