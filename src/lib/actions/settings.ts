'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import type { ActionResult } from '@/lib/actions/punches'

const schema = z.object({
  daily_goal_minutes: z.number().int().min(0).max(1440),
  work_days: z.array(z.number().int().min(0).max(6)).max(7),
  entry_limit_time: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .nullable(),
  warn_before_minutes: z.number().int().min(0).max(720),
  default_balance_target: z.enum(['banco', 'hora_extra']),
  banco_goal_minutes: z.number().int().min(0).max(100000).nullable(),
  banco_goal_type: z.enum(['acumulado', 'mensal']),
  monthly_salary_cents: z.number().int().min(0).nullable(),
  overtime_percent: z.number().int().min(0).max(300),
})

export async function updateSettings(input: z.infer<typeof schema>): Promise<ActionResult> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  const supabase = await createClient()
  const { data: userRes } = await supabase.auth.getUser()
  if (!userRes.user) return { ok: false, error: 'Sessão expirada — entre novamente' }
  const { error } = await supabase.from('settings').upsert({
    user_id: userRes.user.id,
    ...parsed.data,
    entry_limit_time: parsed.data.entry_limit_time ? parsed.data.entry_limit_time + ':00' : null,
    updated_at: new Date().toISOString(),
  })
  if (error) return { ok: false, error: error.message }
  revalidatePath('/hoje')
  revalidatePath('/calendario')
  revalidatePath('/detalhado')
  revalidatePath('/mais')
  return { ok: true }
}
