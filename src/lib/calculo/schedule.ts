import { pairPunches } from './pairs'
import type { CalcPunch } from './types'

/** Meta diária (duração) derivada do horário: (saída − entrada) − almoço, nunca negativa. */
export function dailyGoalFromSchedule(
  startMinutes: number,
  endMinutes: number,
  lunchMinutes: number
): number {
  return Math.max(0, endMinutes - startMinutes - lunchMinutes)
}

/**
 * Hora extra do dia (baseada no relógio): soma dos minutos trabalhados APÓS a saída prevista.
 * Par aberto: usa `nowMinutes` como fim se for hoje; em dia passado, ignora (dia inconsistente).
 */
export function overtimeAfterEnd(input: {
  punches: CalcPunch[]
  endMinutes: number
  isToday?: boolean
  nowMinutes?: number
}): number {
  const { pairs, broken } = pairPunches(input.punches)
  if (broken) return 0
  let total = 0
  for (const pair of pairs) {
    let end: number | null = pair.end ? pair.end.minutes : null
    if (end === null) {
      if (input.isToday && input.nowMinutes !== undefined) end = input.nowMinutes
      else continue
    }
    total += Math.max(0, end - Math.max(pair.start.minutes, input.endMinutes))
  }
  return total
}
