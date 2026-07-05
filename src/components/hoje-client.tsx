'use client'

import { useEffect, useOptimistic, useRef, useState } from 'react'
import { MetricsHeader } from '@/components/metrics-header'
import { DayLive } from '@/components/day-live'
import { DayMeta } from '@/components/day-meta'
import { GoalBar } from '@/components/goal-bar'
import { PunchFab } from '@/components/punch-fab'
import { PunchList } from '@/components/punch-list'
import { useToast } from '@/components/toast'
import { WeekStrip } from '@/components/week-strip'
import { bancoProgress, bancoHoje } from '@/lib/calculo/goal'
import { bancoTotal, type DayTotals } from '@/lib/calculo/month'
import { addDays, monthOf, weekdayOf } from '@/lib/calculo/tz'
import { fmtHM, parseHM } from '@/lib/calculo/format'
import { overtimeValueCents, fmtBRL } from '@/lib/calculo/dinheiro'
import { buildEmptyDay } from '@/lib/day-view'
import type { DayComputed, PunchView } from '@/lib/data'
import type { Settings } from '@/lib/types'

const WEEKDAYS = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.']

function titleOf(date: string, today: string): string {
  if (date === today) return 'Hoje'
  const [y, m, d] = date.split('-')
  return `${WEEKDAYS[weekdayOf(date)]}, ${d}/${m}/${y.slice(2)}`
}

export function HojeClient({
  days,
  dayTotals,
  settings,
  today,
  initialDate,
}: {
  days: Record<string, DayComputed>
  dayTotals: DayTotals[]
  settings: Settings
  today: string
  initialDate: string
}) {
  const [currentDate, setCurrentDate] = useState(initialDate)
  const [slide, setSlide] = useState<'left' | 'right' | null>(null)
  const touchStartX = useRef<number | null>(null)

  function goToDate(next: string, dir: 'left' | 'right') {
    setSlide(dir)
    setCurrentDate(next)
  }

  // Mantém a URL sincronizada sem recarregar (links continuam compartilháveis).
  useEffect(() => {
    window.history.replaceState(null, '', `/hoje?date=${currentDate}`)
  }, [currentDate])

  const day = days[currentDate] ?? buildEmptyDay(currentDate, settings, today, 0)
  const showToast = useToast()
  const [optimisticPunches, addOptimisticPunch] = useOptimistic(
    day.punches,
    (current: PunchView[], punch: PunchView) => [...current, punch].sort((a, b) => a.minutes - b.minutes)
  )
  const banco = bancoTotal(dayTotals)
  const limitMinutes = settings.entry_limit_time ? parseHM(settings.entry_limit_time.slice(0, 5)) : null
  const scheduledEndMinutes = parseHM(settings.scheduled_end.slice(0, 5))
  const goToday = useRef<() => void>(() => setCurrentDate(today))
  goToday.current = () => setCurrentDate(today)

  // Atalho: clicar na aba "Hoje" quando já está em /hoje volta ao dia atual.
  useEffect(() => {
    const handler = () => goToday.current()
    window.addEventListener('baterponto:go-today', handler)
    return () => window.removeEventListener('baterponto:go-today', handler)
  }, [])

  const progress = bancoProgress({
    days: dayTotals,
    goalMinutes: settings.banco_goal_minutes,
    goalType: settings.banco_goal_type,
    month: monthOf(currentDate),
  })
  const bancoHojeMinutes = bancoHoje(day.summary)
  // Hora extra do dia = tempo trabalhado após a saída prevista (relógio).
  const overtimeToday =
    !day.summary.inconsistent && day.summary.overtimeMinutes > 0 && settings.monthly_salary_cents
      ? overtimeValueCents(day.summary.overtimeMinutes, settings.monthly_salary_cents, settings.overtime_percent)
      : null

  return (
    <main>
      <MetricsHeader
        title={titleOf(currentDate, today)}
        onPrev={() => goToDate(addDays(currentDate, -1), 'right')}
        onNext={() => goToDate(addDays(currentDate, 1), 'left')}
        totalMinutes={day.summary.workedMinutes}
        saldoLabel="Saldo do dia"
        saldoMinutes={day.summary.saldoMinutes}
        bancoMinutes={banco}
      />
      <div
        key={currentDate}
        className={`flex flex-col gap-4 p-4 ${slide === 'left' ? 'slide-left' : slide === 'right' ? 'slide-right' : ''}`}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0].clientX
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return
          const dx = e.changedTouches[0].clientX - touchStartX.current
          touchStartX.current = null
          if (dx <= -60) goToDate(addDays(currentDate, 1), 'left')
          else if (dx >= 60) goToDate(addDays(currentDate, -1), 'right')
        }}
      >
        <WeekStrip
          days={days}
          settings={settings}
          today={today}
          currentDate={currentDate}
          onPick={setCurrentDate}
        />
        <GoalBar progress={progress} bancoHojeMinutes={bancoHojeMinutes} />
        <DayLive
          date={currentDate}
          punches={optimisticPunches}
          isWorkDay={day.isWorkDay}
          goalMinutes={settings.daily_goal_minutes}
          limitMinutes={limitMinutes}
          warnBeforeMinutes={settings.warn_before_minutes}
        />
        <PunchList date={currentDate} punches={optimisticPunches} />
        {overtimeToday !== null && (
          <p className="grad-card rounded-xl px-4 py-3 text-center text-sm font-semibold">
            Hora extra do dia: <span className="text-positive">{fmtHM(day.summary.overtimeMinutes)}</span> ·{' '}
            <span className="text-gold">{fmtBRL(overtimeToday)}</span>
          </p>
        )}
        <DayMeta date={currentDate} tags={day.tags} description={day.description} />
      </div>
      <PunchFab
        date={currentDate}
        isToday={currentDate === today}
        punchCount={optimisticPunches.length}
        entryLimitMinutes={limitMinutes}
        scheduledEndMinutes={scheduledEndMinutes}
        onOptimistic={addOptimisticPunch}
        onToast={showToast}
      />
    </main>
  )
}
