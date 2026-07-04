'use client'

import Link from 'next/link'
import { fmtHM, fmtSigned } from '@/lib/calculo/format'
import type { BancoProgress } from '@/lib/calculo/goal'

export function GoalBar({ progress, bancoHojeMinutes }: { progress: BancoProgress; bancoHojeMinutes: number }) {
  if (progress.target === null) {
    return (
      <Link href="/mais" className="grad-card block rounded-xl px-4 py-3 text-center text-sm font-semibold text-gold">
        Defina sua meta de banco de horas →
      </Link>
    )
  }
  const pct = Math.round(progress.pct * 100)
  return (
    <div className="grad-card rounded-xl px-4 py-3">
      <div className="flex items-center justify-between text-sm font-semibold">
        <span>Banco {fmtHM(progress.current)} / {fmtHM(progress.target)}</span>
        <span>{pct}%</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
        <div className="glow-gold h-full bg-gold" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-center text-xs text-muted">
        Banco hoje: <span className={bancoHojeMinutes < 0 ? 'text-negative' : 'text-positive'}>{fmtSigned(bancoHojeMinutes)}</span>
      </p>
    </div>
  )
}
