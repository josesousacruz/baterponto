import Link from 'next/link'
import { fmtSigned, fmtHM } from '@/lib/calculo/format'

export function MetricsHeader({
  title,
  prevHref,
  nextHref,
  totalMinutes,
  saldoLabel,
  saldoMinutes,
  bancoMinutes,
}: {
  title: string
  prevHref: string
  nextHref: string
  totalMinutes: number
  saldoLabel: string
  saldoMinutes: number
  bancoMinutes: number
}) {
  const saldoColor = saldoMinutes < 0 ? 'text-negative' : 'text-positive'
  const bancoColor = bancoMinutes < 0 ? 'text-negative' : 'text-positive'
  return (
    <header className="rounded-b-3xl bg-header px-4 pb-6 pt-4">
      <div className="flex items-center justify-between">
        <Link href={prevHref} className="px-3 py-1 text-2xl" aria-label="Anterior">‹</Link>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <Link href={nextHref} className="px-3 py-1 text-2xl" aria-label="Próximo">›</Link>
      </div>
      <div className="mt-4 grid grid-cols-3 text-center">
        <div>
          <p className="text-sm text-muted">Total horas</p>
          <p className="text-xl font-bold">{fmtHM(totalMinutes)}</p>
        </div>
        <div>
          <p className="text-sm text-muted">{saldoLabel}</p>
          <p className={`text-xl font-bold ${saldoColor}`}>{fmtSigned(saldoMinutes)}</p>
        </div>
        <div>
          <p className="text-sm text-muted">Banco horas</p>
          <p className={`text-xl font-bold ${bancoColor}`}>{fmtSigned(bancoMinutes)}</p>
        </div>
      </div>
    </header>
  )
}
