'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const credentials = z.object({
  email: z.string().email(),
  password: z.string().min(6),
})

function fail(message: string): never {
  redirect(`/login?erro=${encodeURIComponent(message)}`)
}

export async function signIn(formData: FormData) {
  const parsed = credentials.safeParse(Object.fromEntries(formData))
  if (!parsed.success) fail('E-mail ou senha inválidos')
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)
  if (error) fail('Não foi possível entrar: ' + error.message)
  redirect('/hoje')
}

export async function signUp(formData: FormData) {
  const parsed = credentials.safeParse(Object.fromEntries(formData))
  if (!parsed.success) fail('E-mail inválido ou senha menor que 6 caracteres')
  const supabase = await createClient()
  const { error } = await supabase.auth.signUp(parsed.data)
  if (error) fail('Não foi possível cadastrar: ' + error.message)
  redirect('/hoje')
}

export async function resetPassword(formData: FormData) {
  const email = z.string().email().safeParse(formData.get('email'))
  if (!email.success) fail('Informe um e-mail válido para recuperar a senha')
  const supabase = await createClient()
  await supabase.auth.resetPasswordForEmail(email.data)
  redirect('/login?erro=' + encodeURIComponent('Enviamos um link de recuperação para o seu e-mail'))
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
