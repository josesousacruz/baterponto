export const APP_TZ = 'America/Bahia'

const partsFmt = (tz: string) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

/** Converte um instante UTC (ISO) para { date: 'YYYY-MM-DD', minutes desde 00:00 } no fuso dado. */
export function localParts(iso: string, tz: string): { date: string; minutes: number } {
  const parts = partsFmt(tz).formatToParts(new Date(iso))
  const get = (type: string) => parts.find((part) => part.type === type)!.value
  const hour = Number(get('hour')) % 24 // Intl pode retornar '24' à meia-noite
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    minutes: hour * 60 + Number(get('minute')),
  }
}

/** Instante UTC (ISO) correspondente a `date` + `minutes` no fuso dado. */
export function utcFromLocal(date: string, minutes: number, tz: string): string {
  let guess = Date.parse(`${date}T00:00:00Z`) + minutes * 60_000
  for (let i = 0; i < 3; i++) {
    const got = localParts(new Date(guess).toISOString(), tz)
    const gotAbs = Date.parse(`${got.date}T00:00:00Z`) + got.minutes * 60_000
    const wantAbs = Date.parse(`${date}T00:00:00Z`) + minutes * 60_000
    if (gotAbs === wantAbs) break
    guess += wantAbs - gotAbs
  }
  return new Date(guess).toISOString()
}

export function localDayUtcRange(date: string, tz: string): { start: string; end: string } {
  return { start: utcFromLocal(date, 0, tz), end: utcFromLocal(addDays(date, 1), 0, tz) }
}

export function todayLocal(tz: string, now: Date = new Date()): string {
  return localParts(now.toISOString(), tz).date
}

export function nowMinutesLocal(tz: string, now: Date = new Date()): number {
  return localParts(now.toISOString(), tz).minutes
}

export function weekdayOf(date: string): number {
  return new Date(`${date}T12:00:00Z`).getUTCDay()
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function monthOf(date: string): string {
  return date.slice(0, 7)
}
