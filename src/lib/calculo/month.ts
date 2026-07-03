export interface DayTotals {
  date: string // 'YYYY-MM-DD'
  saldoMinutes: number
  workedMinutes: number
  balanceTarget: 'banco' | 'hora_extra'
  inconsistent: boolean
}

const valid = (days: DayTotals[]) => days.filter((day) => !day.inconsistent)

export function monthTotals(days: DayTotals[], month: string) {
  const inMonth = valid(days).filter((day) => day.date.startsWith(month))
  return {
    saldoMinutes: inMonth.reduce((sum, day) => sum + day.saldoMinutes, 0),
    workedMinutes: inMonth.reduce((sum, day) => sum + day.workedMinutes, 0),
  }
}

export function bancoTotal(days: DayTotals[]): number {
  return valid(days).reduce((sum, day) => {
    if (day.balanceTarget === 'banco') return sum + day.saldoMinutes
    return sum + Math.min(0, day.saldoMinutes) // déficit desconta do banco mesmo com destino hora extra
  }, 0)
}

export function horaExtraTotal(days: DayTotals[]): number {
  return valid(days)
    .filter((day) => day.balanceTarget === 'hora_extra')
    .reduce((sum, day) => sum + Math.max(0, day.saldoMinutes), 0)
}
