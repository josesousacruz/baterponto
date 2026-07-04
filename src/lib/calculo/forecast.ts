import { pairPunches } from './pairs'
import type { CalcPunch } from './types'

/**
 * Horário previsto de saída (minutos desde 00:00) para cumprir a meta,
 * dado que há uma jornada aberta agora. Retorna null quando:
 * - não há entrada aberta (nada a prever), ou
 * - a sequência é inconsistente, ou
 * - a meta já foi cumprida.
 */
export function exitForecast(input: {
  punches: CalcPunch[]
  goalMinutes: number
  nowMinutes: number
}): number | null {
  const { pairs, broken } = pairPunches(input.punches)
  if (broken) return null
  const open = pairs.find((pair) => pair.end === null)
  if (!open) return null

  let worked = 0
  for (const pair of pairs) {
    if (pair.end) worked += pair.end.minutes - pair.start.minutes
    else worked += Math.max(0, input.nowMinutes - pair.start.minutes)
  }

  const remaining = input.goalMinutes - worked
  if (remaining <= 0) return null
  return input.nowMinutes + remaining
}
