'use client'

import { useState, useTransition } from 'react'
import { ArrowRightLeft, LogIn, LogOut, Pencil, Trash2, Utensils, UtensilsCrossed } from 'lucide-react'
import { deletePunch, updatePunch } from '@/lib/actions/punches'
import { fmtHM } from '@/lib/calculo/format'
import { punchRoles, roleLabel, type PunchRole } from '@/lib/calculo/roles'
import type { PunchView } from '@/lib/data'

function RoleIcon({ role }: { role: PunchRole }) {
  const cls = 'h-5 w-5'
  if (role === 'entrada') return <LogIn className={`${cls} text-positive`} />
  if (role === 'inicio_almoco') return <Utensils className={`${cls} text-gold`} />
  if (role === 'fim_almoco') return <UtensilsCrossed className={`${cls} text-gold`} />
  if (role === 'saida') return <LogOut className={`${cls} text-negative`} />
  return <ArrowRightLeft className={`${cls} text-muted`} />
}

export function PunchList({ date, punches }: { date: string; punches: PunchView[] }) {
  const [editing, setEditing] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const roles = punchRoles(punches.length)

  const rows: React.ReactNode[] = []
  punches.forEach((punch, i) => {
    if (i > 0 && punch.direction === 'entrada' && punches[i - 1].direction === 'saida') {
      rows.push(
        <p key={`interval-${punch.id}`} className="py-1 text-center text-sm text-muted">
          Intervalo de {fmtHM(punch.minutes - punches[i - 1].minutes)}
        </p>
      )
    }
    const role = roles[i]
    rows.push(
      <div key={punch.id} className="grad-card animate-punch-in rounded-xl px-4 py-3">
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
            <button disabled={pending} className="font-bold text-positive" aria-label="Salvar">✓</button>
            <button type="button" onClick={() => setEditing(null)} className="text-muted" aria-label="Cancelar">✕</button>
          </form>
        ) : (
          <div className="flex items-center gap-3">
            <RoleIcon role={role} />
            <div className="flex-1">
              <p className="text-xs text-muted">{roleLabel(role)}</p>
              <button onClick={() => setEditing(punch.id)} className="text-2xl font-semibold">
                {fmtHM(punch.minutes)}
              </button>
            </div>
            <button onClick={() => setEditing(punch.id)} className="text-muted" aria-label="Editar batida">
              <Pencil className="h-4 w-4" />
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
              <Trash2 className="h-4 w-4" />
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
