import { describe, expect, it } from 'vitest'
import { pairPunches } from './pairs'
import type { CalcPunch } from './types'

const p = (id: string, minutes: number, direction: 'entrada' | 'saida'): CalcPunch => ({
  id,
  minutes,
  direction,
})

describe('pairPunches', () => {
  it('pareia entrada→saída em ordem', () => {
    const r = pairPunches([p('1', 483, 'entrada'), p('2', 775, 'saida')])
    expect(r.broken).toBe(false)
    expect(r.pairs).toHaveLength(1)
    expect(r.pairs[0]).toMatchObject({ start: { minutes: 483 }, end: { minutes: 775 } })
  })

  it('ordena por horário antes de parear', () => {
    const r = pairPunches([p('2', 775, 'saida'), p('1', 483, 'entrada')])
    expect(r.broken).toBe(false)
    expect(r.pairs[0].start.minutes).toBe(483)
  })

  it('entrada sem saída vira par aberto (end null), sem quebrar', () => {
    const r = pairPunches([p('1', 483, 'entrada')])
    expect(r.broken).toBe(false)
    expect(r.pairs[0].end).toBeNull()
  })

  it('duas entradas seguidas quebram a sequência', () => {
    const r = pairPunches([p('1', 480, 'entrada'), p('2', 500, 'entrada'), p('3', 600, 'saida')])
    expect(r.broken).toBe(true)
  })

  it('saída sem entrada quebra a sequência', () => {
    const r = pairPunches([p('1', 775, 'saida')])
    expect(r.broken).toBe(true)
    expect(r.pairs).toHaveLength(0)
  })

  it('dois turnos com intervalo', () => {
    const r = pairPunches([
      p('1', 483, 'entrada'),
      p('2', 775, 'saida'),
      p('3', 832, 'entrada'),
      p('4', 1099, 'saida'),
    ])
    expect(r.broken).toBe(false)
    expect(r.pairs).toHaveLength(2)
  })
})
