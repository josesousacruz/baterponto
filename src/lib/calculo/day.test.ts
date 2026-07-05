import { describe, expect, it } from 'vitest'
import { summarizeDay } from './day'
import type { CalcPunch } from './types'

const p = (id: string, minutes: number, direction: 'entrada' | 'saida'): CalcPunch => ({
  id,
  minutes,
  direction,
})

const fullDay: CalcPunch[] = [
  p('1', 8 * 60 + 3, 'entrada'),
  p('2', 12 * 60 + 55, 'saida'),
  p('3', 13 * 60 + 52, 'entrada'),
  p('4', 18 * 60 + 19, 'saida'),
]

describe('summarizeDay', () => {
  it('calcula trabalhado, intervalo e saldo em dia de trabalho', () => {
    const s = summarizeDay({ punches: fullDay, isWorkDay: true, goalMinutes: 480, isToday: false })
    expect(s.workedMinutes).toBe(559) // 09:19
    expect(s.intervals).toEqual([{ afterPair: 0, minutes: 57 }])
    expect(s.saldoMinutes).toBe(79) // 559 - 480
    expect(s.inProgress).toBe(false)
    expect(s.inconsistent).toBe(false)
    expect(s.hasRecord).toBe(true)
  })

  it('dia de trabalho sem registro tem saldo zero', () => {
    const s = summarizeDay({ punches: [], isWorkDay: true, goalMinutes: 480, isToday: false })
    expect(s.saldoMinutes).toBe(0)
    expect(s.hasRecord).toBe(false)
  })

  it('dia com registro desconta a meta mesmo fora da escala', () => {
    // Sábado (fora da escala) trabalhando 8h45 com meta 8h → saldo +45min, não +8h45
    const s = summarizeDay({
      punches: [p('1', 485, 'entrada'), p('2', 720, 'saida'), p('3', 781, 'entrada'), p('4', 1071, 'saida')],
      isWorkDay: false,
      goalMinutes: 480,
      isToday: false,
    })
    expect(s.workedMinutes).toBe(525) // 8h45
    expect(s.saldoMinutes).toBe(45) // 525 - 480
  })

  it('dia curto com registro abate do banco (abaixo da meta)', () => {
    const s = summarizeDay({
      punches: [p('1', 540, 'entrada'), p('2', 660, 'saida')], // 2h
      isWorkDay: false,
      goalMinutes: 480,
      isToday: false,
    })
    expect(s.saldoMinutes).toBe(-360) // 120 - 480
  })

  it('jornada em andamento hoje usa nowMinutes e calcula faltante', () => {
    const s = summarizeDay({
      punches: [p('1', 483, 'entrada')],
      isWorkDay: true,
      goalMinutes: 480,
      isToday: true,
      nowMinutes: 514, // 08:34 -> 31 min trabalhados
    })
    expect(s.inProgress).toBe(true)
    expect(s.workedMinutes).toBe(31)
    expect(s.remainingMinutes).toBe(449) // faltam 07:29
    expect(s.inconsistent).toBe(false)
  })

  it('entrada sem saída em dia passado é inconsistente e sai do cálculo', () => {
    const s = summarizeDay({
      punches: [p('1', 483, 'entrada')],
      isWorkDay: true,
      goalMinutes: 480,
      isToday: false,
    })
    expect(s.inconsistent).toBe(true)
    expect(s.saldoMinutes).toBe(0)
  })

  it('sequência quebrada é inconsistente mesmo hoje', () => {
    const s = summarizeDay({
      punches: [p('1', 480, 'entrada'), p('2', 500, 'entrada')],
      isWorkDay: true,
      goalMinutes: 480,
      isToday: true,
      nowMinutes: 600,
    })
    expect(s.inconsistent).toBe(true)
  })

  it('progress limita em 1', () => {
    const s = summarizeDay({ punches: fullDay, isWorkDay: true, goalMinutes: 480, isToday: false })
    expect(s.progress).toBe(1)
  })

  it('dia inconsistente zera trabalho e neutraliza progresso', () => {
    const s = summarizeDay({
      punches: [p('1', 483, 'entrada')],
      isWorkDay: true,
      goalMinutes: 480,
      isToday: false,
    })
    expect(s.workedMinutes).toBe(0)
    expect(s.remainingMinutes).toBe(480)
    expect(s.progress).toBe(0)
  })
})
