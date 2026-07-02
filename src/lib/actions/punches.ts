'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { parseHM } from '@/lib/calculo/format'
import { APP_TZ, localDayUtcRange, utcFromLocal } from '@/lib/calculo/tz'
import { createClient } from '@/lib/supabase/server'

export interface ActionResult {
  ok: boolean
  error?: string
}

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'data inválida')
const timeSchema = z.string().regex(/^\d{2}:\d{2}$/, 'hora inválida')

function revalidate() {
  revalidatePath('/hoje')
  revalidatePath('/calendario')
  revalidatePath('/detalhado')
  revalidatePath('/mais')
}

/** Bate agora: direção alternada (nº de batidas do dia par → entrada; ímpar → saída). */
export async function punchNow(date: string): Promise<ActionResult> {
  const parsedDate = dateSchema.safeParse(date)
  if (!parsedDate.success) return { ok: false, error: parsedDate.error.issues[0].message }
  const supabase = await createClient()
  const range = localDayUtcRange(parsedDate.data, APP_TZ)
  const { count, error: countError } = await supabase
    .from('punches')
    .select('*', { count: 'exact', head: true })
    .gte('punched_at', range.start)
    .lt('punched_at', range.end)
  if (countError) return { ok: false, error: countError.message }
  const direction = (count ?? 0) % 2 === 0 ? 'entrada' : 'saida'
  const { data: userRes } = await supabase.auth.getUser()
  if (!userRes.user) return { ok: false, error: 'Sessão expirada — entre novamente' }
  const { error } = await supabase.from('punches').insert({
    user_id: userRes.user.id,
    punched_at: new Date().toISOString(),
    direction,
    manual: false,
  })
  if (error)
    return {
      ok: false,
      error: error.code === '23505' ? 'Batida duplicada no mesmo minuto — ignorada' : error.message,
    }
  revalidate()
  return { ok: true }
}

const manualPunchSchema = z.object({
  date: dateSchema,
  time: timeSchema,
  direction: z.enum(['entrada', 'saida']),
  note: z.string().max(200).optional(),
})

export async function addPunch(input: z.infer<typeof manualPunchSchema>): Promise<ActionResult> {
  const parsed = manualPunchSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  const minutes = parseHM(parsed.data.time)
  if (minutes === null) return { ok: false, error: 'hora inválida' }
  const supabase = await createClient()
  const { data: userRes } = await supabase.auth.getUser()
  if (!userRes.user) return { ok: false, error: 'Sessão expirada — entre novamente' }
  const { error } = await supabase.from('punches').insert({
    user_id: userRes.user.id,
    punched_at: utcFromLocal(parsed.data.date, minutes, APP_TZ),
    direction: parsed.data.direction,
    note: parsed.data.note || null,
    manual: true,
  })
  if (error)
    return {
      ok: false,
      error: error.code === '23505' ? 'Batida duplicada no mesmo minuto — ignorada' : error.message,
    }
  revalidate()
  return { ok: true }
}

const updatePunchSchema = z.object({
  id: z.string().uuid(),
  date: dateSchema,
  time: timeSchema,
  direction: z.enum(['entrada', 'saida']),
  note: z.string().max(200).optional(),
})

export async function updatePunch(input: z.infer<typeof updatePunchSchema>): Promise<ActionResult> {
  const parsed = updatePunchSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  const minutes = parseHM(parsed.data.time)
  if (minutes === null) return { ok: false, error: 'hora inválida' }
  const supabase = await createClient()
  const { error } = await supabase
    .from('punches')
    .update({
      punched_at: utcFromLocal(parsed.data.date, minutes, APP_TZ),
      direction: parsed.data.direction,
      note: parsed.data.note || null,
      manual: true,
    })
    .eq('id', parsed.data.id)
  if (error) return { ok: false, error: error.message }
  revalidate()
  return { ok: true }
}

export async function deletePunch(id: string): Promise<ActionResult> {
  const parsed = z.string().uuid().safeParse(id)
  if (!parsed.success) return { ok: false, error: 'id inválido' }
  const supabase = await createClient()
  const { error } = await supabase.from('punches').delete().eq('id', parsed.data)
  if (error) return { ok: false, error: error.message }
  revalidate()
  return { ok: true }
}
