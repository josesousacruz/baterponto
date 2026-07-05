import { describe, expect, it } from 'vitest'
import { bancoTotal, horaExtraTotal, monthTotals } from './month'
import type { DayTotals } from './month'

const d = (
  date: string,
  saldoMinutes: number,
  target: 'banco' | 'hora_extra' = 'banco',
  extra: Partial<DayTotals> = {}
): DayTotals => ({
  date,
  saldoMinutes,
  workedMinutes: Math.max(0, saldoMinutes + 480),
  balanceTarget: target,
  inconsistent: false,
  overtimeMinutes: 0,
  ...extra,
})

describe('totais', () => {
  const days: DayTotals[] = [
    d('2026-06-26', 17),
    d('2026-06-29', 26),
    d('2026-06-30', 32),
    d('2026-07-01', 31),
    d('2026-07-02', 45),
    d('2026-07-05', -20),
    d('2026-07-03', 60, 'banco', { inconsistent: true, overtimeMinutes: 90 }),
  ]

  it('monthTotals soma trabalhado e saldo apenas do mês', () => {
    const t = monthTotals(days, '2026-06')
    expect(t.saldoMinutes).toBe(75) // 17+26+32 = 01:15 (screenshot)
    expect(t.workedMinutes).toBe(497 + 506 + 512)
  })

  it('banco = saldo corrido de todos os dias consistentes (positivos e negativos)', () => {
    // inconsistente (60) fora; negativo (-20) desconta
    expect(bancoTotal(days)).toBe(17 + 26 + 32 + 31 + 45 - 20)
  })

  it('hora extra = soma do tempo após a saída prevista dos dias consistentes', () => {
    const comExtra = [
      d('2026-07-06', 0, 'banco', { overtimeMinutes: 30 }),
      d('2026-07-07', 0, 'banco', { overtimeMinutes: 45 }),
      d('2026-07-08', 0, 'banco', { inconsistent: true, overtimeMinutes: 100 }), // inconsistente não conta
    ]
    expect(horaExtraTotal(comExtra)).toBe(75) // 30 + 45
  })
})
