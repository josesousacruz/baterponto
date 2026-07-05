export type BalanceTarget = 'banco' | 'hora_extra'
export type Direction = 'entrada' | 'saida'

export interface Settings {
  user_id: string
  daily_goal_minutes: number
  work_days: number[] // 0=dom ... 6=sáb
  entry_limit_time: string | null // 'HH:MM:SS'
  warn_before_minutes: number
  default_balance_target: BalanceTarget
  banco_goal_minutes: number | null
  banco_goal_type: 'acumulado' | 'mensal'
  monthly_salary_cents: number | null
  overtime_percent: number
  scheduled_start: string // 'HH:MM:SS' entrada prevista
  scheduled_end: string // 'HH:MM:SS' saída prevista
  lunch_minutes: number // duração do almoço em minutos
}

export interface PunchRow {
  id: string
  user_id: string
  punched_at: string // ISO timestamptz
  direction: Direction
  note: string | null
  manual: boolean
}

export interface DayRecordRow {
  id: string
  user_id: string
  date: string // 'YYYY-MM-DD'
  balance_target: BalanceTarget
  tags: string[]
  description: string | null
}
