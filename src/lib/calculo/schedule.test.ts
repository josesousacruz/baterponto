import { describe, expect, it } from 'vitest'
import { dailyGoalFromSchedule, overtimeAfterEnd } from './schedule'
import type { CalcPunch } from './types'

const p = (id: string, minutes: number, direction: 'entrada' | 'saida'): CalcPunch => ({
  id,
  minutes,
  direction,
})

describe('dailyGoalFromSchedule', () => {
  it('08:00 às 17:00 com 1h de almoço = 8h', () => {
    expect(dailyGoalFromSchedule(480, 1020, 60)).toBe(480)
  })
  it('sem almoço = saída − entrada', () => {
    expect(dailyGoalFromSchedule(480, 960, 0)).toBe(480)
  })
  it('nunca negativa', () => {
    expect(dailyGoalFromSchedule(480, 500, 60)).toBe(0)
  })
})

describe('overtimeAfterEnd', () => {
  it('conta só o tempo trabalhado após a saída prevista', () => {
    // 08:00→18:00, saída prevista 17:00 (1020) → 60 min de hora extra
    const r = overtimeAfterEnd({ punches: [p('1', 480, 'entrada'), p('2', 1080, 'saida')], endMinutes: 1020 })
    expect(r).toBe(60)
  })

  it('com almoço (dois turnos): só o que passa das 17:00', () => {
    const punches = [p('1', 480, 'entrada'), p('2', 720, 'saida'), p('3', 780, 'entrada'), p('4', 1080, 'saida')]
    expect(overtimeAfterEnd({ punches, endMinutes: 1020 })).toBe(60)
  })

  it('saiu antes da saída prevista: sem hora extra', () => {
    const r = overtimeAfterEnd({ punches: [p('1', 480, 'entrada'), p('2', 960, 'saida')], endMinutes: 1020 })
    expect(r).toBe(0)
  })

  it('jornada aberta hoje passando da saída prevista usa nowMinutes', () => {
    const r = overtimeAfterEnd({
      punches: [p('1', 480, 'entrada')],
      endMinutes: 1020,
      isToday: true,
      nowMinutes: 1080,
    })
    expect(r).toBe(60)
  })

  it('par aberto em dia passado não gera hora extra', () => {
    const r = overtimeAfterEnd({ punches: [p('1', 480, 'entrada')], endMinutes: 1020, isToday: false })
    expect(r).toBe(0)
  })

  it('sequência quebrada = 0', () => {
    const punches = [p('1', 480, 'entrada'), p('2', 500, 'entrada')]
    expect(overtimeAfterEnd({ punches, endMinutes: 1020 })).toBe(0)
  })
})
