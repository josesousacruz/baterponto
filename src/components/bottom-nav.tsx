'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const tabs = [
  { href: '/calendario', label: 'Calendário', icon: '📅' },
  { href: '/hoje', label: 'Hoje', icon: '🗓️' },
  { href: '/mais', label: 'Mais', icon: '•••' },
]

export function BottomNav() {
  const pathname = usePathname()
  return (
    <nav className="fixed bottom-0 left-1/2 z-20 w-full max-w-[430px] -translate-x-1/2 border-t border-surface-2 bg-bg">
      <div className="flex">
        {tabs.map((tab) => {
          const active = pathname.startsWith(tab.href)
          const onClick = (event: React.MouseEvent) => {
            if (tab.href === '/hoje' && pathname === '/hoje') {
              event.preventDefault()
              window.dispatchEvent(new Event('baterponto:go-today'))
            }
          }
          return (
            <Link
              key={tab.href}
              href={tab.href}
              onClick={onClick}
              className="flex flex-1 flex-col items-center gap-1 py-3 text-sm"
            >
              <span className={`rounded-full px-5 py-1 ${active ? 'bg-accent' : ''}`} aria-hidden>
                {tab.icon}
              </span>
              <span className={active ? 'font-semibold' : 'text-muted'}>{tab.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
