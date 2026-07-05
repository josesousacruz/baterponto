import type { Metadata, Viewport } from 'next'
import './globals.css'
import { SwRegister } from '@/components/sw-register'

export const metadata: Metadata = {
  title: 'BaterPonto',
  description: 'Controle de ponto pessoal',
  manifest: '/manifest.webmanifest',
  applicationName: 'BaterPonto',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    title: 'BaterPonto',
    statusBarStyle: 'black-translucent',
  },
  // meta legada para iOS < 16.4 abrir em tela cheia (o Next 15 só emite a moderna)
  other: { 'apple-mobile-web-app-capable': 'yes' },
}

export const viewport: Viewport = {
  themeColor: '#3b2273',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="mx-auto min-h-dvh max-w-[430px] bg-bg shadow-2xl">{children}</div>
        <SwRegister />
      </body>
    </html>
  )
}
