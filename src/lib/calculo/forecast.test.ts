import { describe, expect, it } from 'vitest'
import { exitForecast } from './forecast'
import type { CalcPunch } from './types'

const p = (id: string, minutes: number, direction: 'entrada' | 'saida'): CalcPunch => ({
  id,
  minutes,
  direction,
})

describe('exitForecast', () => {
  it('jornada aberta simples: saída = agora + (meta - trabalhado)', () => {
    // entrou 08:00 (480), agora 12:00 (720) => trabalhou 240, meta 480 => faltam 240 => saída 16:00 (960)
    expect(exitForecast({ punches: [p('1', 480, 'entrada')], goalMinutes: 480, nowMinutes: 720 })).toBe(960)
  })

  it('considera intervalo já fechado', () => {
    // 08:00->12:00 (240) fechado; 13:00 entrou de novo, agora 14:00 => +60 = 300 trabalhado
    // faltam 180 => saída 14:00+180 = 17:00 (1020)
    const punches = [p('1', 480, 'entrada'), p('2', 720, 'saida'), p('3', 780, 'entrada')]
    expect(exitForecast({ punches, goalMinutes: 480, nowMinutes: 840 })).toBe(1020)
  })

  it('sem jornada aberta (nenhuma entrada) retorna null', () => {
    expect(exitForecast({ punches: [], goalMinutes: 480, nowMinutes: 600 })).toBeNull()
  })

  it('dia já fechado (última é saída) retorna null', () => {
    const punches = [p('1', 480, 'entrada'), p('2', 960, 'saida')]
    expect(exitForecast({ punches, goalMinutes: 480, nowMinutes: 1000 })).toBeNull()
  })

  it('meta já cumprida retorna null', () => {
    // entrou 08:00, agora 16:30 (990) => trabalhou 510 > meta 480
    expect(exitForecast({ punches: [p('1', 480, 'entrada')], goalMinutes: 480, nowMinutes: 990 })).toBeNull()
  })

  it('sequência quebrada retorna null', () => {
    const punches = [p('1', 480, 'entrada'), p('2', 500, 'entrada')]
    expect(exitForecast({ punches, goalMinutes: 480, nowMinutes: 600 })).toBeNull()
  })
})
