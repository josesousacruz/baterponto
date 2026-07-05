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

/** Saldo corrido do banco de horas: soma dos saldos de todos os dias consistentes (positivos e negativos). */
export function bancoTotal(days: DayTotals[]): number {
  return valid(days).reduce((sum, day) => sum + day.saldoMinutes, 0)
}

/** Hora extra a receber: parte positiva do saldo de cada dia consistente (déficits não descontam da hora extra). */
export function horaExtraTotal(days: DayTotals[]): number {
  return valid(days).reduce((sum, day) => sum + Math.max(0, day.saldoMinutes), 0)
}
