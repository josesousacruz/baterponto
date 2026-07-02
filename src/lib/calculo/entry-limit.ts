export type EntryLimitStatus =
  | { kind: 'none' }
  | { kind: 'warning'; minutesLeft: number }
  | { kind: 'late'; minutesLate: number }

export function entryLimitStatus(opts: {
  nowMinutes: number
  limitMinutes: number | null
  warnBeforeMinutes: number
  hasEntry: boolean
  isWorkDay: boolean
}): EntryLimitStatus {
  const { nowMinutes, limitMinutes, warnBeforeMinutes, hasEntry, isWorkDay } = opts
  if (limitMinutes === null || hasEntry || !isWorkDay) return { kind: 'none' }
  if (nowMinutes > limitMinutes) return { kind: 'late', minutesLate: nowMinutes - limitMinutes }
  if (nowMinutes >= limitMinutes - warnBeforeMinutes)
    return { kind: 'warning', minutesLeft: limitMinutes - nowMinutes }
  return { kind: 'none' }
}
