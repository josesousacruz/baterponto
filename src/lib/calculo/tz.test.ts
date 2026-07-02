import { describe, expect, it } from 'vitest'
import { APP_TZ, addDays, localDayUtcRange, localParts, monthOf, todayLocal, utcFromLocal, weekdayOf } from './tz'

describe('tz (America/Bahia, UTC-3)', () => {
  it('localParts converte ISO UTC para data e minutos locais', () => {
    // 11:03 UTC = 08:03 local = 483 minutos
    expect(localParts('2026-07-01T11:03:00.000Z', APP_TZ)).toEqual({ date: '2026-07-01', minutes: 483 })
  })

  it('localParts na virada do dia', () => {
    expect(localParts('2026-07-01T02:30:00.000Z', APP_TZ)).toEqual({ date: '2026-06-30', minutes: 1410 }) // 23:30 do dia anterior
  })

  it('utcFromLocal é o inverso de localParts', () => {
    const iso = utcFromLocal('2026-07-01', 483, APP_TZ) // 08:03 local
    expect(iso).toBe('2026-07-01T11:03:00.000Z')
  })

  it('localDayUtcRange cobre o dia local inteiro', () => {
    expect(localDayUtcRange('2026-07-01', APP_TZ)).toEqual({
      start: '2026-07-01T03:00:00.000Z',
      end: '2026-07-02T03:00:00.000Z',
    })
  })

  it('todayLocal usa o relógio informado', () => {
    expect(todayLocal(APP_TZ, new Date('2026-07-02T01:00:00.000Z'))).toBe('2026-07-01')
  })

  it('weekdayOf retorna 0=dom..6=sáb', () => {
    expect(weekdayOf('2026-07-01')).toBe(3) // quarta
    expect(weekdayOf('2026-07-05')).toBe(0) // domingo
  })

  it('addDays e monthOf', () => {
    expect(addDays('2026-06-30', 1)).toBe('2026-07-01')
    expect(addDays('2026-07-01', -1)).toBe('2026-06-30')
    expect(monthOf('2026-07-01')).toBe('2026-07')
  })
})
