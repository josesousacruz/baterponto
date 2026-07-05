import { pairPunches } from './pairs'
import { overtimeAfterEnd } from './schedule'
import type { CalcPunch } from './types'

export interface DayInput {
  punches: CalcPunch[]
  isWorkDay: boolean
  goalMinutes: number
  isToday: boolean
  nowMinutes?: number
  scheduledEndMinutes?: number
}

export interface Interval {
  afterPair: number
  minutes: number
}

/**
 * Resumo calculado do dia.
 * Quando `inconsistent` é true, `workedMinutes` e `saldoMinutes` são zerados e
 * `remainingMinutes`/`progress` NÃO são significativos (refletem o dia zerado).
 * Consumidores devem checar `inconsistent` antes de exibir esses campos.
 */
export interface DaySummary {
  workedMinutes: number
  intervals: Interval[]
  saldoMinutes: number
  inProgress: boolean
  inconsistent: boolean
  hasRecord: boolean
  remainingMinutes: number
  progress: number
  overtimeMinutes: number // trabalhado após a saída prevista (hora extra p/ R$)
}

export function summarizeDay(input: DayInput): DaySummary {
  const { pairs, broken } = pairPunches(input.punches)
  const hasRecord = input.punches.length > 0
  const openPair = pairs.find((pair) => pair.end === null)
  const inProgress = !!openPair && input.isToday && !broken
  const inconsistent = broken || (!!openPair && !input.isToday)

  let workedMinutes = 0
  if (!inconsistent) {
    for (const pair of pairs) {
      if (pair.end) workedMinutes += pair.end.minutes - pair.start.minutes
      else if (inProgress && input.nowMinutes !== undefined)
        workedMinutes += Math.max(0, input.nowMinutes - pair.start.minutes)
    }
  }

  const intervals: Interval[] = []
  for (let i = 1; i < pairs.length; i++) {
    const prevEnd = pairs[i - 1].end
    if (prevEnd) intervals.push({ afterPair: i - 1, minutes: pairs[i].start.minutes - prevEnd.minutes })
  }

  // Dia de trabalho: saldo = trabalhado − meta. Dia fora da escala: tudo trabalhado é extra
  // (não desconta meta, pois não é dia previsto). Dia sem registro é neutro (0).
  const saldoMinutes = inconsistent || !hasRecord
    ? 0
    : input.isWorkDay
      ? workedMinutes - input.goalMinutes
      : workedMinutes

  const remainingMinutes = Math.max(0, input.goalMinutes - workedMinutes)
  const progress = input.goalMinutes === 0 ? 1 : Math.min(1, workedMinutes / input.goalMinutes)

  const overtimeMinutes =
    inconsistent || input.scheduledEndMinutes === undefined
      ? 0
      : overtimeAfterEnd({
          punches: input.punches,
          endMinutes: input.scheduledEndMinutes,
          isToday: input.isToday,
          nowMinutes: input.nowMinutes,
        })

  return {
    workedMinutes,
    intervals,
    saldoMinutes,
    inProgress,
    inconsistent,
    hasRecord,
    remainingMinutes,
    progress,
    overtimeMinutes,
  }
}
