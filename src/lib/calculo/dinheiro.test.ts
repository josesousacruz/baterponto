import { describe, expect, it } from 'vitest'
import { hourlyRateCents, overtimeValueCents, fmtBRL } from './dinheiro'

describe('dinheiro', () => {
  it('valor-hora = salário / 220 (CLT), em centavos', () => {
    // R$ 2.200,00 => 220000 centavos / 220 = 1000 centavos = R$ 10,00/h
    expect(hourlyRateCents(220000)).toBe(1000)
  })

  it('valor de 1h extra com 50% de adicional', () => {
    // 60 min a R$10/h * 1,5 = R$15,00 = 1500 centavos
    expect(overtimeValueCents(60, 220000, 50)).toBe(1500)
  })

  it('proporcional a minutos e arredonda em centavos', () => {
    // 45 min a R$10/h * 1,5 = 10*0.75*1.5 = R$11,25 = 1125
    expect(overtimeValueCents(45, 220000, 50)).toBe(1125)
  })

  it('minutos <= 0 valem zero', () => {
    expect(overtimeValueCents(0, 220000, 50)).toBe(0)
    expect(overtimeValueCents(-30, 220000, 50)).toBe(0)
  })

  it('fmtBRL formata centavos como moeda pt-BR', () => {
    expect(fmtBRL(6136)).toBe('R$ 61,36')
    expect(fmtBRL(0)).toBe('R$ 0,00')
    expect(fmtBRL(1500)).toBe('R$ 15,00')
  })
})
