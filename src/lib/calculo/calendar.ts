import { addDays, weekdayOf } from './tz'

const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

/** Semanas (dom→sáb) do mês 'YYYY-MM'; células fora do mês são null. */
export function monthGrid(month: string): (string | null)[][] {
  const [year, monthNum] = month.split('-').map(Number)
  const daysInMonth = new Date(Date.UTC(year, monthNum, 0)).getUTCDate()
  const firstWeekday = new Date(Date.UTC(year, monthNum - 1, 1)).getUTCDay()
  const cells: (string | null)[] = Array(firstWeekday).fill(null)
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(`${month}-${String(day).padStart(2, '0')}`)
  }
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (string | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

export function shiftMonth(month: string, delta: number): string {
  const [year, monthNum] = month.split('-').map(Number)
  const d = new Date(Date.UTC(year, monthNum - 1 + delta, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

export function monthLabel(month: string): string {
  const [year, monthNum] = month.split('-').map(Number)
  return `${MONTHS[monthNum - 1]} ${year}`
}

/** Os 7 dias (dom→sáb) da semana que contém `date`. */
export function weekDates(date: string): string[] {
  const start = addDays(date, -weekdayOf(date))
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}
