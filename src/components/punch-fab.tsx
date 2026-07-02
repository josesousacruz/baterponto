'use client'

import { useState, useTransition } from 'react'
import { addPunch, punchNow } from '@/lib/actions/punches'

export function PunchFab({ date, isToday }: { date: string; isToday: boolean }) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  return (
    <>
      <div className="pointer-events-none fixed bottom-20 left-1/2 z-20 w-full max-w-[430px] -translate-x-1/2">
        <button
          onClick={() => setOpen(true)}
          aria-label="Adicionar batida"
          className="pointer-events-auto absolute bottom-4 right-4 h-16 w-16 rounded-2xl bg-gold text-4xl font-bold text-black shadow-lg"
        >
          +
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
                    const result = await punchNow(date)
                    setError(result.ok ? null : (result.error ?? 'erro'))
                    if (result.ok) setOpen(false)
                  })
                }
                className="mb-4 w-full rounded-xl bg-gold py-3 font-bold text-black"
              >
                Bater agora
              </button>
            )}
            <form
              className="flex flex-col gap-3"
              action={(formData) => {
                startTransition(async () => {
                  const result = await addPunch({
                    date,
                    time: String(formData.get('time')),
                    direction: formData.get('direction') === 'saida' ? 'saida' : 'entrada',
                    note: String(formData.get('note') ?? '') || undefined,
                  })
                  setError(result.ok ? null : (result.error ?? 'erro'))
                  if (result.ok) setOpen(false)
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
