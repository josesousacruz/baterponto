import { summarizeDay, type DaySummary } from '@/lib/calculo/day'
import { parseHM } from '@/lib/calculo/format'
import type { DayTotals } from '@/lib/calculo/month'
import { APP_TZ, localParts, nowMinutesLocal, todayLocal, weekdayOf } from '@/lib/calculo/tz'
import { createClient } from '@/lib/supabase/server'
import type { BalanceTarget, DayRecordRow, Direction, PunchRow, Settings } from '@/lib/types'

export interface PunchView {
  id: string
  minutes: number
  direction: Direction
  note: string | null
  manual: boolean
}

export interface DayComputed {
  date: string
  isWorkDay: boolean
  punches: PunchView[]
  summary: DaySummary
  balanceTarget: BalanceTarget
  tags: string[]
  description: string | null
}

export async function getUserId(): Promise<string> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('não autenticado')
  return user.id
}

/** Lê as configurações; cria a linha padrão no primeiro acesso. */
export async function loadSettings(): Promise<Settings> {
  const supabase = await createClient()
  const userId = await getUserId()
  const { data, error } = await supabase.from('settings').select('*').eq('user_id', userId).maybeSingle()
  if (error) throw error
  if (data) return data as Settings
  const { data: created, error: insertError } = await supabase
    .from('settings')
    .insert({ user_id: userId })
    .select('*')
    .single()
  if (insertError) throw insertError
  return created as Settings
}

/** Carrega TODAS as batidas e day_records do usuário e monta os dias computados. */
export async function loadAllDays(settings: Settings): Promise<Map<string, DayComputed>> {
  const supabase = await createClient()
  const [punchesRes, recordsRes] = await Promise.all([
    supabase.from('punches').select('*').order('punched_at'),
    supabase.from('day_records').select('*'),
  ])
  if (punchesRes.error) throw punchesRes.error
  if (recordsRes.error) throw recordsRes.error

  const recordByDate = new Map<string, DayRecordRow>(
    (recordsRes.data as DayRecordRow[]).map((row) => [row.date, row])
  )
  const punchesByDate = new Map<string, PunchView[]>()
  for (const row of punchesRes.data as PunchRow[]) {
    const { date, minutes } = localParts(row.punched_at, APP_TZ)
    const list = punchesByDate.get(date) ?? []
    list.push({ id: row.id, minutes, direction: row.direction, note: row.note, manual: row.manual })
    punchesByDate.set(date, list)
  }

  const today = todayLocal(APP_TZ)
  const nowMin = nowMinutesLocal(APP_TZ)
  const allDates = new Set([...punchesByDate.keys(), ...recordByDate.keys()])
  const days = new Map<string, DayComputed>()
  for (const date of allDates) {
    days.set(date, buildDay(date, punchesByDate.get(date) ?? [], recordByDate.get(date), settings, today, nowMin))
  }
  return days
}

export function buildDay(
  date: string,
  punches: PunchView[],
  record: DayRecordRow | undefined,
  settings: Settings,
  today: string,
  nowMin: number
): DayComputed {
  const isWorkDay = settings.work_days.includes(weekdayOf(date))
  const scheduledEndMinutes = parseHM(settings.scheduled_end.slice(0, 5)) ?? undefined
  const summary = summarizeDay({
    punches,
    isWorkDay,
    goalMinutes: settings.daily_goal_minutes,
    isToday: date === today,
    nowMinutes: nowMin,
    scheduledEndMinutes,
  })
  return {
    date,
    isWorkDay,
    punches: [...punches].sort((a, b) => a.minutes - b.minutes),
    summary,
    balanceTarget: record?.balance_target ?? settings.default_balance_target,
    tags: record?.tags ?? [],
    description: record?.description ?? null,
  }
}

export function toDayTotals(days: Map<string, DayComputed>): DayTotals[] {
  return [...days.values()].map((day) => ({
    date: day.date,
    saldoMinutes: day.summary.saldoMinutes,
    workedMinutes: day.summary.workedMinutes,
    balanceTarget: day.balanceTarget,
    inconsistent: day.summary.inconsistent,
    overtimeMinutes: day.summary.overtimeMinutes,
  }))
}
