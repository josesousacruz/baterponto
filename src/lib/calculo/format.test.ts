import { describe, expect, it } from 'vitest'
import { fmtHM, fmtSigned, parseHM } from './format'

describe('format', () => {
  it('fmtHM formata minutos como HH:MM', () => {
    expect(fmtHM(75)).toBe('01:15')
    expect(fmtHM(559)).toBe('09:19')
    expect(fmtHM(0)).toBe('00:00')
    expect(fmtHM(1440 + 30)).toBe('24:30')
  })

  it('fmtSigned inclui sinal negativo', () => {
    expect(fmtSigned(31)).toBe('00:31')
    expect(fmtSigned(-31)).toBe('-00:31')
    expect(fmtSigned(0)).toBe('00:00')
  })

  it('parseHM converte HH:MM em minutos e rejeita inválidos', () => {
    expect(parseHM('08:03')).toBe(483)
    expect(parseHM('00:00')).toBe(0)
    expect(parseHM('24:00')).toBeNull()
    expect(parseHM('8h30')).toBeNull()
    expect(parseHM('12:60')).toBeNull()
  })
})
