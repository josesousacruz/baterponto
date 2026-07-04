import Link from 'next/link'
import { MetricsHeader } from '@/components/metrics-header'
import { monthGrid, monthLabel, shiftMonth, weekDates } from '@/lib/calculo/calendar'
import { fmtHM, fmtSigned } from '@/lib/calculo/format'
import { bancoProgress, bancoHoje } from '@/lib/calculo/goal'
import { bancoTotal, monthTotals } from '@/lib/calculo/month'
import { APP_TZ, addDays, monthOf, todayLocal, weekdayOf } from '@/lib/calculo/tz'
import { loadAllDays, loadSettings, toDayTotals } from '@/lib/data'

const WEEKDAYS = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.']

export default async function CalendarioPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; visao?: string; ref?: string }>
}) {
  const params = await searchParams
  const today = todayLocal(APP_TZ)
  const semana = params.visao === 'semana'
  const ref = /^\d{4}-\d{2}-\d{2}$/.test(params.ref ?? '') ? params.ref! : today
  const month = /^\d{4}-\d{2}$/.test(params.mes ?? '') ? params.mes! : monthOf(semana ? ref : today)

  const settings = await loadSettings()
  const days = await loadAllDays(settings)
  const totals = toDayTotals(days)
  const monthSum = monthTotals(totals, month)
  const banco = bancoTotal(totals)
  const grid = monthGrid(month)

  const progress = bancoProgress({
    days: totals,
    goalMinutes: settings.banco_goal_minutes,
    goalType: settings.banco_goal_type,
    month,
  })

  const weekDays = semana ? weekDates(ref) : []
  const validWeek = totals.filter((day) => weekDays.includes(day.date) && !day.inconsistent)
  const weekSum = {
    workedMinutes: validWeek.reduce((sum, day) => sum + day.workedMinutes, 0),
    saldoMinutes: validWeek.reduce((sum, day) => sum + day.saldoMinutes, 0),
  }

  const prevHref = semana
    ? `/calendario?visao=semana&ref=${addDays(ref, -7)}`
    : `/calendario?mes=${shiftMonth(month, -1)}`
  const nextHref = semana
    ? `/calendario?visao=semana&ref=${addDays(ref, 7)}`
    : `/calendario?mes=${shiftMonth(month, 1)}`

  return (
    <main>
      <MetricsHeader
        title={monthLabel(month)}
        prevHref={prevHref}
        nextHref={nextHref}
        totalMinutes={semana ? weekSum.workedMinutes : monthSum.workedMinutes}
        saldoLabel={semana ? 'Saldo da semana' : 'Saldo do mês'}
        saldoMinutes={semana ? weekSum.saldoMinutes : monthSum.saldoMinutes}
        bancoMinutes={banco}
      />
      {progress.target !== null && (
        <div className="grad-card mx-4 mt-3 rounded-xl px-4 py-2">
          <div className="flex items-center justify-between text-sm font-semibold">
            <span>Meta banco {fmtHM(progress.current)} / {fmtHM(progress.target)}</span>
            <span>{Math.round(progress.pct * 100)}%</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2">
            <div className="glow-gold h-full bg-gold" style={{ width: `${Math.round(progress.pct * 100)}%` }} />
          </div>
        </div>
      )}
      <div className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <Link href={`/detalhado?mes=${month}`} className="text-sm text-gold underline">
            ☰ Ver detalhado
          </Link>
          <div className="flex gap-2">
            <Link
              href={`/calendario?mes=${month}`}
              className={`rounded-xl border px-4 py-1 text-sm font-semibold ${
                !semana ? 'border-gold bg-accent text-gold' : 'border-surface-2'
              }`}
            >
              {!semana ? '✓ ' : ''}Mês
            </Link>
            <Link
              href={`/calendario?visao=semana&ref=${semana ? ref : month === monthOf(today) ? today : `${month}-01`}`}
              className={`rounded-xl border px-4 py-1 text-sm font-semibold ${
                semana ? 'border-gold bg-accent text-gold' : 'border-surface-2'
              }`}
            >
              {semana ? '✓ ' : ''}Semana
            </Link>
          </div>
        </div>
        {semana ? (
          <div className="flex flex-col gap-2">
            {weekDates(ref).map((date) => {
              const day = days.get(date)
              const saldo = day && day.summary.hasRecord ? day.summary.saldoMinutes : null
              return (
                <Link
                  key={date}
                  href={`/hoje?date=${date}`}
                  className="flex items-center justify-between rounded-xl bg-surface px-4 py-3"
                >
                  <span className={`font-semibold ${date === today ? 'text-gold' : ''}`}>
                    {WEEKDAYS[weekdayOf(date)]} {date.slice(8)}/{date.slice(5, 7)}
                  </span>
                  {day?.summary.inconsistent ? (
                    <span className="text-sm text-negative">inconsistente</span>
                  ) : saldo !== null ? (
                    <span className="text-sm">
                      {fmtHM(day!.summary.workedMinutes)}{' '}
                      <span className={saldo < 0 ? 'text-negative' : 'text-positive'}>
                        {fmtSigned(saldo)}
                      </span>
                    </span>
                  ) : (
                    <span className="text-sm text-muted">—</span>
                  )}
                </Link>
              )
            })}
          </div>
        ) : (
        <table className="w-full table-fixed border-collapse">
          <thead>
            <tr>
              {WEEKDAYS.map((weekday, i) => (
                <th
                  key={weekday}
                  className={`border border-surface-2 py-2 text-sm font-normal ${
                    settings.work_days.includes(i) ? '' : 'text-muted'
                  }`}
                >
                  {weekday}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.map((week, weekIndex) => (
              <tr key={weekIndex}>
                {week.map((date, cellIndex) => {
                  if (!date) return <td key={cellIndex} className="border border-surface-2" />
                  const day = days.get(date)
                  const dayNumber = Number(date.slice(8))
                  const isWorkDay = settings.work_days.includes(cellIndex) // coluna 0=dom ... 6=sáb
                  return (
                    <td key={date} className="h-20 border border-surface-2 align-top">
                      <Link href={`/hoje?date=${date}`} className="block h-full p-1">
                        <span
                          className={`text-lg font-bold ${isWorkDay ? '' : 'text-muted'} ${
                            date === today ? 'text-gold' : ''
                          }`}
                        >
                          {dayNumber}
                          <span className="text-xs text-muted">/{Number(date.slice(5, 7))}</span>
                        </span>
                        {day?.summary.inconsistent && <p className="text-xs text-negative">!</p>}
                        {day && day.summary.hasRecord && !day.summary.inconsistent && (
                          (() => {
                            const contrib = bancoHoje(day.summary, day.balanceTarget)
                            const isOvertime = day.balanceTarget === 'hora_extra' && day.summary.saldoMinutes > 0
                            return (
                              <p className={`mt-1 text-sm ${isOvertime ? 'text-gold' : contrib < 0 ? 'text-negative' : 'text-positive'}`}>
                                {isOvertime ? fmtSigned(day.summary.saldoMinutes) : fmtSigned(contrib)}
                              </p>
                            )
                          })()
                        )}
                      </Link>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        )}
      </div>
    </main>
  )
}
