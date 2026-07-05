'use client'

import { useEffect, useState } from 'react'
import { summarizeDay } from '@/lib/calculo/day'
import { entryLimitStatus } from '@/lib/calculo/entry-limit'
import { exitForecast } from '@/lib/calculo/forecast'
import { fmtHM } from '@/lib/calculo/format'
import { APP_TZ, nowMinutesLocal, todayLocal } from '@/lib/calculo/tz'
import type { PunchView } from '@/lib/data'

export function DayLive({
  date,
  punches,
  isWorkDay,
  goalMinutes,
  limitMinutes,
  warnBeforeMinutes,
}: {
  date: string
  punches: PunchView[]
  isWorkDay: boolean
  goalMinutes: number
  limitMinutes: number | null
  warnBeforeMinutes: number
}) {
  // new Date() no estado inicial: pequena divergência SSR/cliente é aceitável aqui —
  // só afeta texto derivado e se autocorrige no primeiro tick de 30s.
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const isToday = todayLocal(APP_TZ, now) === date
  const nowMinutes = nowMinutesLocal(APP_TZ, now)
  const summary = summarizeDay({ punches, isWorkDay, goalMinutes, isToday, nowMinutes })
  const hasEntry = punches.some((punch) => punch.direction === 'entrada')
  const limit = isToday
    ? entryLimitStatus({ nowMinutes, limitMinutes, warnBeforeMinutes, hasEntry, isWorkDay })
    : { kind: 'none' as const }
  const pct = Math.round(summary.progress * 10000) / 100
  const exit = isToday && summary.inProgress ? exitForecast({ punches, goalMinutes, nowMinutes }) : null
  // Saída pode cair no dia seguinte (jornada longa/tardia): mostra HH:MM dentro de 24h + rótulo "amanhã".
  const exitLabel = exit === null ? null : `${fmtHM(exit % 1440)}${exit >= 1440 ? ' (amanhã)' : ''}`

  return (
    <div className="flex flex-col gap-3">
      {limit.kind === 'warning' && (
        <p className="rounded-xl bg-gold/20 px-4 py-3 text-sm font-semibold text-gold">
          ⚠️ Faltam {limit.minutesLeft} min para o limite de entrada
        </p>
      )}
      {limit.kind === 'late' && (
        <p className="rounded-xl bg-negative/20 px-4 py-3 text-sm font-semibold text-negative">
          ⏰ Limite de entrada ultrapassado há {limit.minutesLate} min
        </p>
      )}
      {summary.inconsistent && (
        <p className="rounded-xl bg-negative/20 px-4 py-3 text-sm font-semibold text-negative">
          Batidas incompletas neste dia — falta registrar a saída para contar no banco.
        </p>
      )}
      <div className="grad-card rounded-xl px-4 py-3">
        <div className="flex items-center justify-between text-sm font-semibold">
          <span>Faltam: {fmtHM(summary.remainingMinutes)}</span>
          <span>{pct.toFixed(2)}%</span>
          <span>Meta: {fmtHM(goalMinutes)}</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full bg-positive" style={{ width: `${pct}%` }} />
        </div>
        {isToday && summary.inProgress && (
          <p className="mt-2 text-center text-sm font-semibold text-gold">
            {exitLabel !== null ? `🕔 Saída prevista ${exitLabel}` : '✓ Meta cumprida'}
          </p>
        )}
      </div>
    </div>
  )
}
