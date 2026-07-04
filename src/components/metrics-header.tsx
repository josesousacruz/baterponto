import Link from 'next/link'
import { fmtSigned, fmtHM } from '@/lib/calculo/format'

export function MetricsHeader({
  title,
  prevHref,
  nextHref,
  onPrev,
  onNext,
  totalMinutes,
  saldoLabel,
  saldoMinutes,
  bancoMinutes,
}: {
  title: string
  prevHref?: string
  nextHref?: string
  onPrev?: () => void
  onNext?: () => void
  totalMinutes: number
  saldoLabel: string
  saldoMinutes: number
  bancoMinutes: number
}) {
  const saldoColor = saldoMinutes < 0 ? 'text-negative' : 'text-positive'
  const bancoColor = bancoMinutes < 0 ? 'text-negative' : 'text-positive'
  const Prev = onPrev ? (
    <button onClick={onPrev} className="px-3 py-1 text-2xl" aria-label="Anterior">‹</button>
  ) : (
    <Link href={prevHref ?? '#'} className="px-3 py-1 text-2xl" aria-label="Anterior">‹</Link>
  )
  const Next = onNext ? (
    <button onClick={onNext} className="px-3 py-1 text-2xl" aria-label="Próximo">›</button>
  ) : (
    <Link href={nextHref ?? '#'} className="px-3 py-1 text-2xl" aria-label="Próximo">›</Link>
  )
  return (
    <header className="grad-header rounded-b-3xl px-4 pb-6 pt-4">
      <div className="flex items-center justify-between">
        {Prev}
        <h1 className="text-2xl font-semibold">{title}</h1>
        {Next}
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
