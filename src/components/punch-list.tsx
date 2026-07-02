'use client'

import { useState, useTransition } from 'react'
import { deletePunch, updatePunch } from '@/lib/actions/punches'
import { fmtHM } from '@/lib/calculo/format'
import type { PunchView } from '@/lib/data'

export function PunchList({ date, punches }: { date: string; punches: PunchView[] }) {
  const [editing, setEditing] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const rows: React.ReactNode[] = []
  punches.forEach((punch, i) => {
    if (i > 0 && punch.direction === 'entrada' && punches[i - 1].direction === 'saida') {
      rows.push(
        <p key={`interval-${punch.id}`} className="py-1 text-center text-sm text-muted">
          Intervalo de {fmtHM(punch.minutes - punches[i - 1].minutes)}
        </p>
      )
    }
    rows.push(
      <div key={punch.id} className="rounded-xl bg-surface px-4 py-3">
        {editing === punch.id ? (
          <form
            className="flex items-center gap-2"
            action={(formData) => {
              startTransition(async () => {
                const result = await updatePunch({
                  id: punch.id,
                  date,
                  time: String(formData.get('time')),
                  direction: punch.direction,
                  note: String(formData.get('note') ?? '') || undefined,
                })
                setError(result.ok ? null : (result.error ?? 'erro'))
                if (result.ok) setEditing(null)
              })
            }}
          >
            <input
              name="time"
              type="time"
              defaultValue={fmtHM(punch.minutes)}
              required
              className="rounded bg-surface-2 px-2 py-1"
            />
            <input
              name="note"
              placeholder="Descrição"
              defaultValue={punch.note ?? ''}
              className="min-w-0 flex-1 rounded bg-surface-2 px-2 py-1 text-sm"
            />
            <button disabled={pending} className="font-bold text-positive">✓</button>
            <button type="button" onClick={() => setEditing(null)} className="text-muted">✕</button>
          </form>
        ) : (
          <div className="flex items-center gap-3">
            <span aria-label={punch.direction}>{punch.direction === 'entrada' ? '➡️' : '⬅️'}</span>
            <button onClick={() => setEditing(punch.id)} className="flex-1 text-center text-2xl font-semibold">
              {fmtHM(punch.minutes)}
            </button>
            <button
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const result = await deletePunch(punch.id)
                  setError(result.ok ? null : (result.error ?? 'erro'))
                })
              }
              className="text-muted"
              aria-label="Excluir batida"
            >
              🗑️
            </button>
          </div>
        )}
        {punch.note && editing !== punch.id && (
          <p className="mt-1 text-center text-xs text-muted">{punch.note}</p>
        )}
      </div>
    )
  })

  return (
    <div className="flex flex-col gap-2">
      {error && <p className="rounded-lg bg-negative/20 px-3 py-2 text-sm text-negative">{error}</p>}
      {punches.length === 0 && <p className="py-6 text-center text-muted">Sem batidas neste dia</p>}
      {rows}
    </div>
  )
}
