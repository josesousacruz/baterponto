'use client'

import { useTransition } from 'react'
import { upsertDayRecord } from '@/lib/actions/day-records'
import type { BalanceTarget } from '@/lib/types'

export function BalanceTargetSelector({ date, current }: { date: string; current: BalanceTarget }) {
  const [pending, startTransition] = useTransition()
  const options: { value: BalanceTarget; label: string }[] = [
    { value: 'banco', label: 'Banco de horas' },
    { value: 'hora_extra', label: 'Hora extra' },
  ]
  return (
    <div>
      <p className="mb-2 text-center font-semibold">Enviar saldo do dia para</p>
      <div className="flex justify-center gap-3">
        {options.map((option) => (
          <button
            key={option.value}
            disabled={pending}
            onClick={() => startTransition(() => upsertDayRecord({ date, balanceTarget: option.value }).then(() => {}))}
            className={`rounded-xl border px-4 py-2 font-semibold ${
              current === option.value ? 'border-gold bg-accent text-gold' : 'border-surface-2 bg-surface'
            }`}
          >
            {current === option.value ? '✓ ' : ''}
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
