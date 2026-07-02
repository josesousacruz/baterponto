import { MetricsHeader } from '@/components/metrics-header'
import { BalanceTargetSelector } from '@/components/balance-target'
import { DayLive } from '@/components/day-live'
import { DayMeta } from '@/components/day-meta'
import { PunchFab } from '@/components/punch-fab'
import { PunchList } from '@/components/punch-list'
import { bancoTotal } from '@/lib/calculo/month'
import { APP_TZ, addDays, todayLocal, weekdayOf } from '@/lib/calculo/tz'
import { buildDay, loadAllDays, loadSettings, toDayTotals } from '@/lib/data'
import { parseHM } from '@/lib/calculo/format'

const WEEKDAYS = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.']

function titleOf(date: string, today: string): string {
  if (date === today) return 'Hoje'
  const [y, m, d] = date.split('-')
  return `${WEEKDAYS[weekdayOf(date)]}, ${d}/${m}/${y.slice(2)}`
}

export default async function HojePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  const params = await searchParams
  const today = todayLocal(APP_TZ)
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? '') ? params.date! : today

  const settings = await loadSettings()
  const days = await loadAllDays(settings)
  const day = days.get(date) ?? buildDay(date, [], undefined, settings, today, 0)
  const banco = bancoTotal(toDayTotals(days))
  const limitMinutes = settings.entry_limit_time ? parseHM(settings.entry_limit_time.slice(0, 5)) : null

  return (
    <main>
      <MetricsHeader
        title={titleOf(date, today)}
        prevHref={`/hoje?date=${addDays(date, -1)}`}
        nextHref={`/hoje?date=${addDays(date, 1)}`}
        totalMinutes={day.summary.workedMinutes}
        saldoLabel="Saldo do dia"
        saldoMinutes={day.summary.saldoMinutes}
        bancoMinutes={banco}
      />
      <div className="flex flex-col gap-4 p-4">
        <DayLive
          date={date}
          punches={day.punches}
          isWorkDay={day.isWorkDay}
          goalMinutes={settings.daily_goal_minutes}
          limitMinutes={limitMinutes}
          warnBeforeMinutes={settings.warn_before_minutes}
        />
        <PunchList date={date} punches={day.punches} />
        <BalanceTargetSelector date={date} current={day.balanceTarget} />
        <DayMeta date={date} tags={day.tags} description={day.description} />
      </div>
      <PunchFab date={date} isToday={date === today} />
    </main>
  )
}
