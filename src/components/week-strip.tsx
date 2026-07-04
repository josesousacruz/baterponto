'use client'

import { weekDates } from '@/lib/calculo/calendar'
import { fmtSigned } from '@/lib/calculo/format'
import { weekdayOf } from '@/lib/calculo/tz'
import { buildEmptyDay } from '@/lib/day-view'
import type { DayComputed } from '@/lib/data'
import type { Settings } from '@/lib/types'

const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

export function WeekStrip({
  days,
  settings,
  today,
  currentDate,
  onPick,
}: {
  days: Record<string, DayComputed>
  settings: Settings
  today: string
  currentDate: string
  onPick: (date: string) => void
}) {
  return (
    <div className="flex gap-1">
      {weekDates(currentDate).map((date) => {
        const day = days[date] ?? buildEmptyDay(date, settings, today, 0)
        const hasRecord = day.summary.hasRecord
        const saldo = hasRecord && !day.summary.inconsistent ? day.summary.saldoMinutes : null
        return (
          <button
            key={date}
            onClick={() => onPick(date)}
            className={`flex-1 rounded-lg py-1.5 text-center ${
              date === currentDate ? 'bg-accent' : 'bg-surface'
            } ${date === today ? 'outline outline-1 outline-gold' : ''}`}
          >
            <span className="block text-[10px] text-muted">{WD[weekdayOf(date)]}</span>
            <span className="block text-xs font-semibold">{date.slice(8)}</span>
            {day.summary.inconsistent ? (
              <span className="block text-[10px] text-negative">!</span>
            ) : saldo !== null ? (
              <span className={`block text-[10px] ${saldo < 0 ? 'text-negative' : 'text-positive'}`}>
                {fmtSigned(saldo)}
              </span>
            ) : (
              <span className="block text-[10px] text-muted">—</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
