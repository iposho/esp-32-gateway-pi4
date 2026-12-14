import { NextResponse, type NextRequest } from 'next/server'
import { getAuthClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  let body: { email?: string; password?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid body' }, { status: 400 })
  }

  const { email = '', password = '' } = body

  if (!email || !password) {
    return NextResponse.json({ error: 'Email и пароль обязательны' }, { status: 400 })
  }

  const supabase = await getAuthClient()
  if (!supabase) {
    console.error('[Auth] login failed: Supabase client is not configured')
    return NextResponse.json({ error: 'Сервис авторизации недоступен' }, { status: 503 })
  }

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    const isInvalidCredentials =
      error.code === 'invalid_credentials' ||
      (error.status === 400 && /invalid login credentials/i.test(error.message))

    if (isInvalidCredentials) {
      return NextResponse.json(
        { error: 'Неверный email или пароль' },
        { status: 401 },
      )
    }

    console.error('[Auth] login failed:', {
      name: error.name,
      status: error.status,
      code: error.code,
      message: error.message,
    })

    if (error.status === 429) {
      return NextResponse.json(
        { error: 'Слишком много попыток входа, попробуйте позже' },
        { status: 429 },
      )
    }

    return NextResponse.json(
      { error: 'Сервис авторизации недоступен' },
      { status: 503 },
    )
  }

  return NextResponse.json({ ok: true })
}
