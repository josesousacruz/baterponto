/** Valor da hora em centavos: salário mensal (centavos) dividido por 220 (jornada CLT). */
export function hourlyRateCents(monthlySalaryCents: number): number {
  return Math.round(monthlySalaryCents / 220)
}

/** Valor a receber por `minutes` de hora extra, com adicional percentual. Só positivos. */
export function overtimeValueCents(
  minutes: number,
  monthlySalaryCents: number,
  overtimePercent: number
): number {
  if (minutes <= 0) return 0
  const rate = hourlyRateCents(monthlySalaryCents)
  return Math.round(rate * (minutes / 60) * (1 + overtimePercent / 100))
}

export function fmtBRL(cents: number): string {
  return 'R$ ' + (cents / 100).toFixed(2).replace('.', ',')
}
