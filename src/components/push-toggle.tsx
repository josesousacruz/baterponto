'use client'

import { useEffect, useState } from 'react'
import { deletePushSubscription, savePushSubscription } from '@/lib/actions/push'

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const arr = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i)
  return arr
}

type Estado = 'carregando' | 'nao-suportado' | 'negado' | 'ativo' | 'inativo' | 'ocupado'

export function PushToggle() {
  const [estado, setEstado] = useState<Estado>('carregando')
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      setEstado('nao-suportado')
      return
    }
    if (Notification.permission === 'denied') {
      setEstado('negado')
      return
    }
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setEstado(sub ? 'ativo' : 'inativo'))
      .catch(() => setEstado('inativo'))
  }, [])

  async function ativar() {
    setEstado('ocupado')
    setMsg(null)
    try {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') {
        setEstado('negado')
        return
      }
      const reg = await navigator.serviceWorker.ready
      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
      if (!key) {
        setMsg('Chave de notificação ausente')
        setEstado('inativo')
        return
      }
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key),
      })
      const json = sub.toJSON()
      const result = await savePushSubscription({
        endpoint: sub.endpoint,
        p256dh: json.keys!.p256dh,
        auth: json.keys!.auth,
      })
      if (!result.ok) {
        setMsg(result.error ?? 'erro')
        setEstado('inativo')
        return
      }
      setEstado('ativo')
    } catch {
      setMsg('Não foi possível ativar as notificações')
      setEstado('inativo')
    }
  }

  async function desativar() {
    setEstado('ocupado')
    setMsg(null)
    try {
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      if (sub) {
        await deletePushSubscription(sub.endpoint)
        await sub.unsubscribe()
      }
      setEstado('inativo')
    } catch {
      setEstado('ativo')
    }
  }

  return (
    <div className="rounded-xl bg-surface px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-semibold">Avisar atraso na entrada</p>
          <p className="text-xs text-muted">Notificação quando faltar pouco para o limite de entrada</p>
        </div>
        {estado === 'carregando' && <span className="text-sm text-muted">…</span>}
        {estado === 'ocupado' && <span className="text-sm text-muted">…</span>}
        {estado === 'nao-suportado' && <span className="text-sm text-muted">indisponível</span>}
        {estado === 'negado' && <span className="text-sm text-negative">bloqueado</span>}
        {estado === 'inativo' && (
          <button onClick={ativar} className="rounded-lg bg-gold px-3 py-1.5 text-sm font-bold text-black">
            Ativar
          </button>
        )}
        {estado === 'ativo' && (
          <button onClick={desativar} className="rounded-lg bg-surface-2 px-3 py-1.5 text-sm font-semibold text-muted">
            Desativar
          </button>
        )}
      </div>
      {estado === 'negado' && (
        <p className="mt-2 text-xs text-muted">
          Notificações bloqueadas. Reative nas configurações do site no navegador.
        </p>
      )}
      {estado === 'nao-suportado' && (
        <p className="mt-2 text-xs text-muted">
          No iPhone, instale o app na tela inicial primeiro (iOS 16.4+) e abra por lá.
        </p>
      )}
      {msg && <p className="mt-2 text-xs text-negative">{msg}</p>}
    </div>
  )
}
