'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import type { ActionResult } from '@/lib/actions/punches'

const schema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  balanceTarget: z.enum(['banco', 'hora_extra']).optional(),
  tags: z.array(z.string().min(1).max(30)).max(10).optional(),
  description: z.string().max(500).nullable().optional(),
})

export async function upsertDayRecord(input: z.infer<typeof schema>): Promise<ActionResult> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  const supabase = await createClient()
  const { data: userRes } = await supabase.auth.getUser()
  if (!userRes.user) return { ok: false, error: 'Sessão expirada — entre novamente' }
  const patch: Record<string, unknown> = {}
  if (parsed.data.balanceTarget !== undefined) patch.balance_target = parsed.data.balanceTarget
  if (parsed.data.tags !== undefined) patch.tags = parsed.data.tags
  if (parsed.data.description !== undefined) patch.description = parsed.data.description
  const { error } = await supabase
    .from('day_records')
    .upsert(
      { user_id: userRes.user.id, date: parsed.data.date, ...patch },
      { onConflict: 'user_id,date' }
    )
  if (error) return { ok: false, error: error.message }
  revalidatePath('/hoje')
  revalidatePath('/calendario')
  revalidatePath('/detalhado')
  revalidatePath('/mais')
  return { ok: true }
}
