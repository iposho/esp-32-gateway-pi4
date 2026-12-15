import { NextResponse, type NextRequest } from 'next/server'

export async function POST(req: NextRequest) {
  const secret = process.env.RESET_PATH_SECRET
  const email = process.env.RESET_EMAIL
  const body = await req.json().catch(() => null)
  if (!secret || !email || body?.secret !== secret) {
    return NextResponse.json({ error: 'not found' }, { status: 404 })
  }

  const redirectTo = process.env.RESET_REDIRECT_URL || 'https://esp32.kuzyak.in/reset-password'
  try {
    const res = await fetch(
      `${process.env.SUPABASE_URL}/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo)}`,
      {
        method: 'POST',
        headers: {
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
        signal: AbortSignal.timeout(15000),
      },
    )
    if (res.status === 429) {
      return NextResponse.json({ error: 'rate_limited' }, { status: 429 })
    }
    if (!res.ok) {
      console.error('[Auth] reset request failed:', res.status)
      return NextResponse.json({ error: 'unavailable' }, { status: 503 })
    }
  } catch (error) {
    console.error('[Auth] reset request failed:', error)
    return NextResponse.json({ error: 'unavailable' }, { status: 503 })
  }
  return NextResponse.json({ ok: true })
}
