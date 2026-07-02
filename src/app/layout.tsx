import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'BaterPonto',
  description: 'Controle de ponto pessoal',
}

export const viewport: Viewport = { themeColor: '#3b2273' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="mx-auto min-h-dvh max-w-[430px] bg-bg shadow-2xl">{children}</div>
      </body>
    </html>
  )
}
