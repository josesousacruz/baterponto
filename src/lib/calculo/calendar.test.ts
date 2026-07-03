import { describe, expect, it } from 'vitest'
import { monthGrid, monthLabel, shiftMonth, weekDates } from './calendar'

describe('calendar', () => {
  it('monthGrid de junho/2026 começa em domingo com célula vazia até dia 1 (seg)', () => {
    const grid = monthGrid('2026-06')
    expect(grid[0][0]).toBeNull() // dom 31/mai
    expect(grid[0][1]).toBe('2026-06-01')
    expect(grid.at(-1)![2]).toBe('2026-06-30')
    expect(grid.every((week) => week.length === 7)).toBe(true)
  })

  it('shiftMonth navega entre meses e vira o ano', () => {
    expect(shiftMonth('2026-06', 1)).toBe('2026-07')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
  })

  it('monthLabel em português', () => {
    expect(monthLabel('2026-06')).toBe('junho 2026')
  })

  it('weekDates retorna dom→sáb da semana que contém a data', () => {
    expect(weekDates('2026-07-01')).toEqual([
      '2026-06-28', '2026-06-29', '2026-06-30', '2026-07-01', '2026-07-02', '2026-07-03', '2026-07-04',
    ])
  })
})
