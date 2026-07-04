import { describe, expect, it } from 'vitest'
import { bancoProgress, bancoHoje } from './goal'
import type { DayTotals } from './month'

const d = (
  date: string,
  saldoMinutes: number,
  target: 'banco' | 'hora_extra' = 'banco'
): DayTotals => ({
  date,
  saldoMinutes,
  workedMinutes: Math.max(0, saldoMinutes + 480),
  balanceTarget: target,
  inconsistent: false,
})

describe('bancoProgress', () => {
  const days: DayTotals[] = [d('2026-06-30', 60), d('2026-07-01', 30), d('2026-07-02', 45)]

  it('acumulado soma todos os meses', () => {
    const r = bancoProgress({ days, goalMinutes: 300, goalType: 'acumulado', month: '2026-07' })
    expect(r.current).toBe(135)
    expect(r.target).toBe(300)
    expect(r.pct).toBeCloseTo(0.45, 5)
  })

  it('mensal soma só o mês corrente', () => {
    const r = bancoProgress({ days, goalMinutes: 300, goalType: 'mensal', month: '2026-07' })
    expect(r.current).toBe(75) // 30 + 45
  })

  it('sem meta: target null e pct 0', () => {
    const r = bancoProgress({ days, goalMinutes: null, goalType: 'acumulado', month: '2026-07' })
    expect(r.target).toBeNull()
    expect(r.pct).toBe(0)
  })

  it('pct nunca passa de 1', () => {
    const r = bancoProgress({ days, goalMinutes: 60, goalType: 'acumulado', month: '2026-07' })
    expect(r.pct).toBe(1)
  })
})

describe('bancoHoje', () => {
  it('destino banco = saldo do dia', () => {
    expect(bancoHoje({ inconsistent: false, saldoMinutes: 31 }, 'banco')).toBe(31)
  })

  it('destino hora extra: só o déficit desconta do banco', () => {
    expect(bancoHoje({ inconsistent: false, saldoMinutes: 45 }, 'hora_extra')).toBe(0)
    expect(bancoHoje({ inconsistent: false, saldoMinutes: -30 }, 'hora_extra')).toBe(-30)
  })

  it('dia inconsistente contribui zero', () => {
    expect(bancoHoje({ inconsistent: true, saldoMinutes: 60 }, 'banco')).toBe(0)
  })
})
