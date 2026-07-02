'use client'

import { useState, useTransition } from 'react'
import { upsertDayRecord } from '@/lib/actions/day-records'

export function DayMeta({
  date,
  tags,
  description,
}: {
  date: string
  tags: string[]
  description: string | null
}) {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  return (
    <div className="rounded-xl bg-surface px-4 py-3">
      <button onClick={() => setOpen(!open)} className="w-full text-left text-sm font-semibold">
        🏷️ Tags e descrição do dia {open ? '▴' : '▾'}
      </button>
      {!open && (tags.length > 0 || description) && (
        <p className="mt-1 text-xs text-muted">
          {tags.map((tagName) => `#${tagName}`).join(' ')} {description ?? ''}
        </p>
      )}
      {open && (
        <form
          className="mt-3 flex flex-col gap-2"
          action={(formData) => {
            startTransition(async () => {
              const raw = String(formData.get('tags') ?? '')
              const parsedTags = raw.split(',').map((tagName) => tagName.trim()).filter(Boolean)
              const result = await upsertDayRecord({
                date,
                tags: parsedTags,
                description: String(formData.get('description') ?? '').trim() || null,
              })
              setMessage(result.ok ? null : (result.error ?? 'erro'))
              if (result.ok) setOpen(false)
            })
          }}
        >
          <input
            name="tags"
            defaultValue={tags.join(', ')}
            placeholder="Tags separadas por vírgula"
            className="rounded bg-surface-2 px-3 py-2 text-sm"
          />
          <textarea
            name="description"
            defaultValue={description ?? ''}
            placeholder="Descrição do dia"
            rows={2}
            className="rounded bg-surface-2 px-3 py-2 text-sm"
          />
          <button disabled={pending} className="rounded-lg bg-gold py-2 text-sm font-bold text-black">
            Salvar
          </button>
          {message && <p className="text-center text-xs text-negative">{message}</p>}
        </form>
      )}
    </div>
  )
}
