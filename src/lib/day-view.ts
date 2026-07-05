import { summarizeDay } from '@/lib/calculo/day'
import { weekdayOf } from '@/lib/calculo/tz'
import type { DayComputed } from '@/lib/data'
import type { Settings } from '@/lib/types'

/** Constrói um DayComputed vazio (sem batidas) para um dia sem registro. Puro, sem I/O. */
export function buildEmptyDay(date: string, settings: Settings, today: string, nowMin: number): DayComputed {
  const isWorkDay = settings.work_days.includes(weekdayOf(date))
  const summary = summarizeDay({
    punches: [],
    isWorkDay,
    goalMinutes: settings.daily_goal_minutes,
    isToday: date === today,
    nowMinutes: nowMin,
  })
  return {
    date,
    isWorkDay,
    punches: [],
    summary,
    balanceTarget: settings.default_balance_target,
    tags: [],
    description: null,
  }
}
