// Edge Function: avisa (Web Push) quem está chegando ao limite de entrada sem ter batido entrada.
// Invocada por cron (pg_cron) a cada poucos minutos. Usa service role (bypassa RLS).
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const TZ_OFFSET_MIN = -180 // America/Bahia = UTC-3 fixo

function localParts(now: Date) {
  const local = new Date(now.getTime() + TZ_OFFSET_MIN * 60000)
  return {
    date: local.toISOString().slice(0, 10),
    minutes: local.getUTCHours() * 60 + local.getUTCMinutes(),
    weekday: local.getUTCDay(), // 0=dom ... 6=sáb
  }
}

function localDayUtcRange(date: string) {
  const midnightUtc = Date.parse(`${date}T00:00:00Z`)
  const start = new Date(midnightUtc - TZ_OFFSET_MIN * 60000).toISOString()
  const end = new Date(midnightUtc - TZ_OFFSET_MIN * 60000 + 86_400_000).toISOString()
  return { start, end }
}

function hm(min: number) {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}

Deno.serve(async (req) => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )
  webpush.setVapidDetails(
    Deno.env.get('VAPID_SUBJECT')!,
    Deno.env.get('VAPID_PUBLIC')!,
    Deno.env.get('VAPID_PRIVATE')!
  )

  const body = await req.json().catch(() => ({}))

  // Modo teste: dispara um push imediato para todas as assinaturas (ou de um user_id),
  // ignorando janela/dedup. Usado para validar a entrega no dispositivo.
  if (body?.test) {
    let query = supabase.from('push_subscriptions').select('endpoint, p256dh, auth')
    if (body.user_id) query = query.eq('user_id', body.user_id)
    const { data: subs } = await query
    const payload = JSON.stringify({
      title: 'BaterPonto',
      body: '🔔 Teste de notificação — está funcionando!',
      url: '/hoje',
      tag: 'teste',
    })
    let sent = 0
    for (const sub of subs ?? []) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload
        )
        sent++
      } catch (e) {
        const code = (e as { statusCode?: number })?.statusCode ?? 0
        if (code === 404 || code === 410) {
          await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
        }
      }
    }
    return json({ ok: true, test: true, sent, total: subs?.length ?? 0 })
  }

  const now = new Date()
  const { date, minutes, weekday } = localParts(now)
  const range = localDayUtcRange(date)

  const { data: settings, error } = await supabase
    .from('settings')
    .select('user_id, entry_limit_time, warn_before_minutes, work_days')
    .not('entry_limit_time', 'is', null)
  if (error) return json({ ok: false, error: error.message }, 500)

  let sent = 0
  let candidatos = 0
  for (const s of settings ?? []) {
    if (!Array.isArray(s.work_days) || !s.work_days.includes(weekday)) continue
    const [lh, lm] = String(s.entry_limit_time).split(':').map(Number)
    const limit = lh * 60 + lm
    const warn = s.warn_before_minutes ?? 30
    // Janela de aviso: de (limite − warn) até o limite.
    if (minutes < limit - warn || minutes > limit) continue

    // Já bateu entrada hoje? então não avisa.
    const { count } = await supabase
      .from('punches')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', s.user_id)
      .eq('direction', 'entrada')
      .gte('punched_at', range.start)
      .lt('punched_at', range.end)
    if ((count ?? 0) > 0) continue

    // Tem assinatura de push? senão nada a enviar (e não marca dedup).
    const { data: subs } = await supabase
      .from('push_subscriptions')
      .select('endpoint, p256dh, auth')
      .eq('user_id', s.user_id)
    if (!subs || subs.length === 0) continue

    // Dedup: no máximo 1 aviso por usuário por dia.
    const { error: dupErr } = await supabase
      .from('entry_limit_notifications')
      .insert({ user_id: s.user_id, date })
    if (dupErr) continue // 23505 = já avisado hoje

    candidatos++
    const left = Math.max(0, limit - minutes)
    const payload = JSON.stringify({
      title: 'BaterPonto',
      body: left > 0
        ? `Faltam ${left} min para o limite de entrada (${hm(limit)})`
        : `Limite de entrada chegando (${hm(limit)})`,
      url: '/hoje',
      tag: 'entrada',
    })
    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload
        )
        sent++
      } catch (e) {
        const code = (e as { statusCode?: number })?.statusCode ?? 0
        if (code === 404 || code === 410) {
          await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
        }
      }
    }
  }

  return json({ ok: true, sent, candidatos, date, minutes })
})

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}
