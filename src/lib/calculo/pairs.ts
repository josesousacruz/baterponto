import type { CalcPunch, Pair, PairingResult } from './types'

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
