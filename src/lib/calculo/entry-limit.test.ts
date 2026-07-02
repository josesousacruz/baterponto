import { describe, expect, it } from 'vitest'
import { entryLimitStatus } from './entry-limit'

const base = { limitMinutes: 490, warnBeforeMinutes: 30, hasEntry: false, isWorkDay: true } // limite 08:10

describe('entryLimitStatus', () => {
  it('longe do limite: nada', () => {
    expect(entryLimitStatus({ ...base, nowMinutes: 400 })).toEqual({ kind: 'none' })
  })

  it('dentro da janela de aviso: warning com minutos restantes', () => {
    expect(entryLimitStatus({ ...base, nowMinutes: 467 })).toEqual({ kind: 'warning', minutesLeft: 23 })
  })

  it('exatamente no limite ainda é warning com 0', () => {
    expect(entryLimitStatus({ ...base, nowMinutes: 490 })).toEqual({ kind: 'warning', minutesLeft: 0 })
  })

  it('após o limite: late com atraso', () => {
    expect(entryLimitStatus({ ...base, nowMinutes: 502 })).toEqual({ kind: 'late', minutesLate: 12 })
  })

  it('já bateu entrada: nada', () => {
    expect(entryLimitStatus({ ...base, nowMinutes: 502, hasEntry: true })).toEqual({ kind: 'none' })
  })

  it('fora da escala ou sem limite configurado: nada', () => {
    expect(entryLimitStatus({ ...base, nowMinutes: 502, isWorkDay: false })).toEqual({ kind: 'none' })
    expect(entryLimitStatus({ ...base, nowMinutes: 502, limitMinutes: null })).toEqual({ kind: 'none' })
  })
})
