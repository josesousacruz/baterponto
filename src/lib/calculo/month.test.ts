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
  ...extra,
})

describe('totais', () => {
  const days: DayTotals[] = [
    d('2026-06-26', 17),
    d('2026-06-29', 26),
    d('2026-06-30', 32),
    d('2026-07-01', 31),
    d('2026-07-02', 45, 'hora_extra'),
    d('2026-07-03', 60, 'banco', { inconsistent: true }),
  ]

  it('monthTotals soma trabalhado e saldo apenas do mês', () => {
    const t = monthTotals(days, '2026-06')
    expect(t.saldoMinutes).toBe(75) // 17+26+32 = 01:15 (screenshot)
    expect(t.workedMinutes).toBe(497 + 506 + 512)
  })

  it('banco acumula todos os meses, só destino banco e dias consistentes', () => {
    expect(bancoTotal(days)).toBe(17 + 26 + 32 + 31)
  })

  it('hora extra acumula separado', () => {
    expect(horaExtraTotal(days)).toBe(45)
  })

  it('dia negativo com destino hora extra desconta do banco', () => {
    const withDeficit = [...days, d('2026-07-06', -30, 'hora_extra')]
    expect(bancoTotal(withDeficit)).toBe(17 + 26 + 32 + 31 - 30)
    expect(horaExtraTotal(withDeficit)).toBe(45)
  })
})
