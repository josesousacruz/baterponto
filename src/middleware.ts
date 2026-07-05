import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  // Exclui assets estáticos (inclui todos os ícones .png/.svg do PWA) do guard de auth,
  // senão o middleware redireciona os ícones para /login e o PWA não carrega o ícone.
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|.*\\.(?:png|svg|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
