'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { parseHM } from '@/lib/calculo/format'
import { dailyGoalFromSchedule } from '@/lib/calculo/schedule'
import { createClient } from '@/lib/supabase/server'
import type { ActionResult } from '@/lib/actions/punches'

const schema = z.object({
  scheduled_start: z.string().regex(/^\d{2}:\d{2}$/),
  scheduled_end: z.string().regex(/^\d{2}:\d{2}$/),
  lunch_minutes: z.number().int().min(0).max(480),
  work_days: z.array(z.number().int().min(0).max(6)).max(7),
  warn_before_minutes: z.number().int().min(0).max(720),
  banco_goal_minutes: z.number().int().min(0).max(100000).nullable(),
  banco_goal_type: z.enum(['acumulado', 'mensal']),
  monthly_salary_cents: z.number().int().min(0).nullable(),
  overtime_percent: z.number().int().min(0).max(300),
})

export async function updateSettings(input: z.infer<typeof schema>): Promise<ActionResult> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'Configurações inválidas' }

  const startMin = parseHM(parsed.data.scheduled_start)
  const endMin = parseHM(parsed.data.scheduled_end)
  if (startMin === null || endMin === null) return { ok: false, error: 'Horário inválido' }
  if (endMin <= startMin) return { ok: false, error: 'A saída deve ser depois da entrada' }
  const dailyGoal = dailyGoalFromSchedule(startMin, endMin, parsed.data.lunch_minutes)
  if (dailyGoal <= 0) return { ok: false, error: 'O almoço não pode ser maior que a jornada' }

  const supabase = await createClient()
  const { data: userRes } = await supabase.auth.getUser()
  if (!userRes.user) return { ok: false, error: 'Sessão expirada — entre novamente' }

  const { error } = await supabase.from('settings').upsert({
    user_id: userRes.user.id,
    work_days: parsed.data.work_days,
    warn_before_minutes: parsed.data.warn_before_minutes,
    banco_goal_minutes: parsed.data.banco_goal_minutes,
    banco_goal_type: parsed.data.banco_goal_type,
    monthly_salary_cents: parsed.data.monthly_salary_cents,
    overtime_percent: parsed.data.overtime_percent,
    scheduled_start: `${parsed.data.scheduled_start}:00`,
    scheduled_end: `${parsed.data.scheduled_end}:00`,
    lunch_minutes: parsed.data.lunch_minutes,
    // Derivados do horário — mantidos em sincronia para o cálculo existente:
    daily_goal_minutes: dailyGoal,
    entry_limit_time: `${parsed.data.scheduled_start}:00`,
    updated_at: new Date().toISOString(),
  })
  if (error) return { ok: false, error: error.message }
  revalidatePath('/hoje')
  revalidatePath('/calendario')
  revalidatePath('/detalhado')
  revalidatePath('/mais')
  return { ok: true }
}
