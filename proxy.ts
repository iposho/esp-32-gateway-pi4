import { type NextRequest, NextResponse } from 'next/server'
import {
  cameraCorsHeaders,
  isCameraRoute,
  isValidCameraToken,
} from '@/lib/camera-auth'
import { updateSession } from '@/lib/supabase/middleware'

/**
 * Supabase Auth middleware.
 * 1. Обновляет сессию (refresh token → новые куки)
 * 2. Защищает /dashboard и /api/* от неавторизованных
 */

const PUBLIC_PATHS = [
  '/',
  '/login',
  '/api/auth/login',
  '/api/auth/logout',
  // Сброс пароля: секрет и токен из письма проверяются в самих страницах/роутах
  '/reset',
  '/reset-password',
  '/api/auth/reset',
  '/api/status',
  '/api/firmware',
  // Внешний сайт; Bearer-токен проверяется в самом роуте
  '/api/flamingo',
]

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Статика и публичные маршруты — пропускаем без проверки
  if (
    pathname.startsWith('/_next') ||
    pathname === '/favicon.ico' ||
    pathname.startsWith('/icon') ||
    pathname.startsWith('/apple-icon') ||
    PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'))
  ) {
    return NextResponse.next()
  }

  // Камера с валидным токеном — для встраивания с других сайтов
  if (isCameraRoute(pathname) && isValidCameraToken(request)) {
    if (request.method === 'OPTIONS') {
      return new NextResponse(null, { status: 204, headers: cameraCorsHeaders })
    }
    return NextResponse.next()
  }

  const { user, supabaseResponse } = await updateSession(request)

  if (!user) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
    }
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
