import { bancoTotal, type DayTotals } from './month'

export interface BancoProgress {
  current: number
  target: number | null
  pct: number
}

/** Progresso da meta de banco de horas. `mensal` conta só o mês corrente. */
export function bancoProgress(input: {
  days: DayTotals[]
  goalMinutes: number | null
  goalType: 'acumulado' | 'mensal'
  month: string // 'YYYY-MM'
}): BancoProgress {
  const scoped =
    input.goalType === 'mensal'
      ? input.days.filter((day) => day.date.startsWith(input.month))
      : input.days
  const current = bancoTotal(scoped)
  const target = input.goalMinutes
  const pct = target && target > 0 ? Math.max(0, Math.min(1, current / target)) : 0
  return { current, target, pct }
}

/** Contribuição de um dia ao banco (coerente com bancoTotal): o saldo do dia, ou 0 se inconsistente. */
export function bancoHoje(summary: { inconsistent: boolean; saldoMinutes: number }): number {
  return summary.inconsistent ? 0 : summary.saldoMinutes
}
