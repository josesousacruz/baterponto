'use client'

import { useState, useTransition } from 'react'
import { Plus } from 'lucide-react'
import { addPunch, punchNow } from '@/lib/actions/punches'
import { nextRole, roleActionLabel } from '@/lib/calculo/roles'
import { parseHM } from '@/lib/calculo/format'
import type { PunchView } from '@/lib/data'

export function PunchFab({
  date,
  isToday,
  punchCount,
  onOptimistic,
  onToast,
}: {
  date: string
  isToday: boolean
  punchCount: number
  onOptimistic: (punch: PunchView) => void
  onToast: (message: string, variant?: 'success' | 'error') => void
}) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const upcoming = nextRole(punchCount)

  return (
    <>
      <div className="pointer-events-none fixed bottom-20 left-1/2 z-20 w-full max-w-[430px] -translate-x-1/2">
        <button
          onClick={() => setOpen(true)}
          aria-label="Adicionar batida"
          className="glow-gold pointer-events-auto absolute bottom-4 right-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gold text-black shadow-lg"
        >
          <Plus className="h-8 w-8" strokeWidth={3} />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/60" onClick={() => setOpen(false)}>
          <div
            className="w-full max-w-[430px] rounded-t-3xl bg-surface-2 p-6 pb-10"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="mb-4 text-center text-lg font-bold">Adicionar batida</h2>
            {error && <p className="mb-3 rounded-lg bg-negative/20 px-3 py-2 text-sm text-negative">{error}</p>}
            {isToday && (
              <button
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    const now = new Date()
                    const minutes = now.getHours() * 60 + now.getMinutes()
                    const direction = punchCount % 2 === 0 ? 'entrada' : 'saida'
                    onOptimistic({ id: `tmp-${minutes}`, minutes, direction, note: null, manual: false })
                    const result = await punchNow(date)
                    if (result.ok) {
                      onToast(`${direction === 'entrada' ? 'Entrada' : 'Saída'} registrada às ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`)
                      setOpen(false)
                    } else {
                      onToast(result.error ?? 'Erro ao registrar', 'error')
                      setError(result.error ?? 'erro')
                    }
                  })
                }
                className="mb-4 w-full rounded-xl bg-gold py-3 font-bold text-black"
              >
                {roleActionLabel(upcoming)}
              </button>
            )}
            <form
              className="flex flex-col gap-3"
              action={(formData) => {
                startTransition(async () => {
                  const time = String(formData.get('time'))
                  const direction = formData.get('direction') === 'saida' ? 'saida' : 'entrada'
                  const mins = parseHM(time)
                  if (mins !== null) onOptimistic({ id: `tmp-${mins}`, minutes: mins, direction, note: null, manual: true })
                  const result = await addPunch({
                    date,
                    time,
                    direction,
                    note: String(formData.get('note') ?? '') || undefined,
                  })
                  if (result.ok) {
                    onToast(`Batida registrada às ${time}`)
                    setOpen(false)
                  } else {
                    onToast(result.error ?? 'Erro ao registrar', 'error')
                    setError(result.error ?? 'erro')
                  }
                })
              }}
            >
              <input name="time" type="time" required className="rounded-xl bg-surface px-4 py-3" />
              <div className="flex gap-3">
                <label className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-surface py-3">
                  <input type="radio" name="direction" value="entrada" defaultChecked /> Entrada
                </label>
                <label className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-surface py-3">
                  <input type="radio" name="direction" value="saida" /> Saída
                </label>
              </div>
              <input name="note" placeholder="Descrição (opcional)" className="rounded-xl bg-surface px-4 py-3" />
              <button disabled={pending} className="rounded-xl bg-surface py-3 font-semibold">
                Adicionar manualmente
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
