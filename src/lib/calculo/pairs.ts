import type { CalcPunch, Pair, PairingResult } from './types'

/**
 * Pareia batidas entrada→saída do dia.
 * Contrato de ordem: o sort é estável — batidas com o mesmo `minutes` mantêm
 * a ordem do array de entrada. O chamador DEVE fornecer as batidas ordenadas
 * pelo timestamp real (a camada de dados ordena por `punched_at`), para que
 * empates no mesmo minuto resolvam na ordem cronológica verdadeira.
 */
export function pairPunches(punches: CalcPunch[]): PairingResult {
  const sorted = [...punches].sort((a, b) => a.minutes - b.minutes)
  const pairs: Pair[] = []
  let broken = false
  let open: CalcPunch | null = null

  for (const punch of sorted) {
    if (punch.direction === 'entrada') {
      if (open) broken = true
      open = punch
    } else {
      if (!open) {
        broken = true
        continue
      }
      pairs.push({ start: open, end: punch })
      open = null
    }
  }
  if (open) pairs.push({ start: open, end: null })
  return { pairs, broken }
}
