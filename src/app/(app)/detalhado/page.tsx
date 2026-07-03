import Link from 'next/link'
import { monthGrid, monthLabel, shiftMonth } from '@/lib/calculo/calendar'
import { fmtHM, fmtSigned } from '@/lib/calculo/format'
import { APP_TZ, monthOf, todayLocal, weekdayOf } from '@/lib/calculo/tz'
import { buildDay, loadAllDays, loadSettings } from '@/lib/data'

const WEEKDAYS = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.']

export default async function DetalhadoPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; filtro?: string; tag?: string; desc?: string }>
}) {
  const params = await searchParams
  const today = todayLocal(APP_TZ)
  const month = /^\d{4}-\d{2}$/.test(params.mes ?? '') ? params.mes! : monthOf(today)
  const filtro = params.filtro === 'trabalho' || params.filtro === 'todos' ? params.filtro : 'registro'
  const showDesc = params.desc === '1'
  const tag = params.tag

  const settings = await loadSettings()
  const days = await loadAllDays(settings)

  const allDates = monthGrid(month).flat().filter((date): date is string => date !== null)
  const visible = allDates
    .map((date) => days.get(date) ?? buildDay(date, [], undefined, settings, today, 0))
    .filter((day) => {
      const hasAnyRecord = day.summary.hasRecord || day.tags.length > 0 || !!day.description
      if (filtro === 'registro' && !hasAnyRecord) return false
      if (filtro === 'trabalho' && !day.isWorkDay) return false
      if (tag && !day.tags.includes(tag)) return false
      return true
    })

  const allTags = [...new Set([...days.values()].flatMap((day) => day.tags))].sort()
  const qs = (patch: Record<string, string | undefined>) => {
    const search = new URLSearchParams({ mes: month, filtro, ...(tag ? { tag } : {}), ...(showDesc ? { desc: '1' } : {}) })
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) search.delete(key)
      else search.set(key, value)
    }
    return `/detalhado?${search.toString()}`
  }

  return (
    <main>
      <header className="rounded-b-3xl bg-header px-4 pb-6 pt-4">
        <div className="flex items-center justify-between">
          <Link href={qs({ mes: shiftMonth(month, -1) })} className="px-3 py-1 text-2xl">‹</Link>
          <h1 className="text-2xl font-semibold text-gold">{monthLabel(month)}</h1>
          <Link href={qs({ mes: shiftMonth(month, 1) })} className="px-3 py-1 text-2xl">›</Link>
        </div>
      </header>
      <div className="flex flex-col gap-4 p-4">
        <div className="text-center">
          <Link href={`/calendario?mes=${month}`} className="text-sm text-gold underline">
            📅 Ver no calendário
          </Link>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Link
            href={qs({ filtro: filtro === 'registro' ? 'todos' : 'registro' })}
            className={`rounded-xl border px-4 py-2 text-sm ${filtro === 'registro' ? 'border-gold text-gold' : 'border-surface-2'}`}
          >
            Com registro
          </Link>
          <Link
            href={qs({ filtro: filtro === 'trabalho' ? 'todos' : 'trabalho' })}
            className={`rounded-xl border px-4 py-2 text-sm ${filtro === 'trabalho' ? 'border-gold text-gold' : 'border-surface-2'}`}
          >
            Dias de trabalho
          </Link>
          <Link
            href={qs({ desc: showDesc ? undefined : '1' })}
            className={`rounded-xl border px-4 py-2 text-sm ${showDesc ? 'border-gold text-gold' : 'border-surface-2'}`}
          >
            Exibir descrições
          </Link>
        </div>
        {allTags.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2">
            <span className="text-sm text-muted">🏷️ Filtro por tag:</span>
            {allTags.map((tagName) => (
              <Link
                key={tagName}
                href={qs({ tag: tag === tagName ? undefined : tagName })}
                className={`rounded-lg px-2 py-1 text-sm ${tag === tagName ? 'bg-accent text-gold' : 'bg-surface'}`}
              >
                {tagName}
              </Link>
            ))}
          </div>
        )}
        {visible.length === 0 && <p className="py-8 text-center text-muted">Nenhum dia para exibir</p>}
        {visible.map((day) => {
          const [, , dayNum] = day.date.split('-')
          const negative = day.summary.saldoMinutes < 0
          return (
            <Link
              key={day.date}
              href={`/hoje?date=${day.date}`}
              className="overflow-hidden rounded-2xl bg-surface"
            >
              <div className="p-4">
                <p className="mb-2 text-center font-semibold">
                  {WEEKDAYS[weekdayOf(day.date)]}, {dayNum} {monthLabel(month).split(' ')[0].slice(0, 3)}.
                </p>
                <div className="flex flex-wrap justify-center gap-3 border-y border-surface-2 py-2 text-sm">
                  {day.punches.length === 0 && <span className="text-muted">sem batidas</span>}
                  {day.punches.map((punch) => (
                    <span key={punch.id}>
                      {punch.direction === 'entrada' ? '➡️' : '⬅️'} {fmtHM(punch.minutes)}
                    </span>
                  ))}
                </div>
                <div className="mt-2 flex justify-between text-sm font-semibold">
                  <span>Tempo trabalhado {fmtHM(day.summary.workedMinutes)}</span>
                  {day.summary.inconsistent ? (
                    <span className="text-negative">Saldo —</span>
                  ) : (
                    <span className={negative ? 'text-negative' : 'text-positive'}>
                      Saldo {fmtSigned(day.summary.saldoMinutes)}
                    </span>
                  )}
                </div>
                {day.summary.inconsistent && (
                  <p className="mt-1 text-center text-xs text-negative">Dia inconsistente</p>
                )}
                {showDesc && day.description && (
                  <p className="mt-2 text-center text-sm text-muted">{day.description}</p>
                )}
                {day.tags.length > 0 && (
                  <p className="mt-1 text-center text-xs text-gold">{day.tags.map((t) => `#${t}`).join(' ')}</p>
                )}
              </div>
              <div className={`h-1.5 ${day.summary.inconsistent || negative ? 'bg-negative' : 'bg-positive'}`} />
            </Link>
          )
        })}
      </div>
    </main>
  )
}
