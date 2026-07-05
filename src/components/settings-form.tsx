'use client'

import { useState, useTransition } from 'react'
import { updateSettings } from '@/lib/actions/settings'
import { fmtHM, parseHM } from '@/lib/calculo/format'
import type { Settings } from '@/lib/types'

const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

function centsToReais(cents: number | null): string {
  return cents === null ? '' : (cents / 100).toFixed(2)
}

export function SettingsForm({ settings }: { settings: Settings }) {
  const [workDays, setWorkDays] = useState<number[]>(settings.work_days)
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  return (
    <form
      className="flex flex-col gap-4"
      action={(formData) => {
        startTransition(async () => {
          setMessage(null)
          const goalMinutes = parseHM(String(formData.get('goal') ?? ''))
          if (goalMinutes === null) {
            setMessage('Meta diária inválida')
            return
          }
          const bancoRaw = String(formData.get('banco_goal') ?? '')
          const bancoMinutes = bancoRaw ? parseHM(bancoRaw) : null
          if (bancoRaw && bancoMinutes === null) {
            setMessage('Meta de banco inválida')
            return
          }
          const salaryRaw = String(formData.get('salary') ?? '').replace(',', '.').trim()
          const salaryCents = salaryRaw ? Math.round(Number(salaryRaw) * 100) : null
          if (salaryRaw && (salaryCents === null || Number.isNaN(salaryCents) || salaryCents < 0)) {
            setMessage('Salário inválido')
            return
          }
          const limit = String(formData.get('limit') ?? '')
          const result = await updateSettings({
            daily_goal_minutes: goalMinutes,
            work_days: workDays,
            entry_limit_time: limit || null,
            warn_before_minutes: Number(formData.get('warn') ?? 30),
            default_balance_target: formData.get('target') === 'hora_extra' ? 'hora_extra' : 'banco',
            banco_goal_minutes: bancoMinutes,
            banco_goal_type: formData.get('banco_type') === 'mensal' ? 'mensal' : 'acumulado',
            monthly_salary_cents: salaryCents,
            overtime_percent: Number(formData.get('overtime') ?? 50),
          })
          setMessage(result.ok ? 'Configurações salvas' : (result.error ?? 'erro'))
        })
      }}
    >
      {message && <p className="rounded-lg bg-surface px-3 py-2 text-center text-sm">{message}</p>}

      <label className="flex items-center justify-between rounded-xl bg-surface px-4 py-3">
        <span>Meta diária</span>
        <input name="goal" type="time" required defaultValue={fmtHM(settings.daily_goal_minutes)} className="rounded bg-surface-2 px-2 py-1" />
      </label>

      <div className="rounded-xl bg-surface px-4 py-3">
        <p className="mb-2">Dias de trabalho</p>
        <div className="flex justify-between">
          {WEEKDAYS.map((label, index) => (
            <button
              key={label}
              type="button"
              aria-pressed={workDays.includes(index)}
              onClick={() =>
                setWorkDays((current) =>
                  current.includes(index) ? current.filter((d) => d !== index) : [...current, index].sort()
                )
              }
              className={`h-10 w-10 rounded-full text-sm ${
                workDays.includes(index) ? 'bg-accent font-bold text-gold' : 'bg-surface-2 text-muted'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-surface px-4 py-3">
        <p className="mb-2 font-semibold">Meta de banco de horas</p>
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted">Alvo (deixe vazio p/ sem meta)</span>
          <input
            name="banco_goal"
            type="time"
            defaultValue={settings.banco_goal_minutes !== null ? fmtHM(settings.banco_goal_minutes) : ''}
            className="rounded bg-surface-2 px-2 py-1"
          />
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-sm text-muted">Tipo</span>
          <select name="banco_type" defaultValue={settings.banco_goal_type} className="rounded bg-surface-2 px-2 py-1">
            <option value="acumulado">Acumulado</option>
            <option value="mensal">Mensal (reseta todo mês)</option>
          </select>
        </div>
      </div>

      <div className="rounded-xl bg-surface px-4 py-3">
        <p className="mb-2 font-semibold">Hora extra em R$</p>
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted">Salário mensal (R$)</span>
          <input
            name="salary"
            inputMode="decimal"
            placeholder="0,00"
            defaultValue={centsToReais(settings.monthly_salary_cents)}
            className="w-28 rounded bg-surface-2 px-2 py-1 text-right"
          />
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-sm text-muted">Adicional (%)</span>
          <input
            name="overtime"
            type="number"
            min={0}
            max={300}
            defaultValue={settings.overtime_percent}
            className="w-20 rounded bg-surface-2 px-2 py-1 text-right"
          />
        </div>
      </div>

      <label className="flex items-center justify-between rounded-xl bg-surface px-4 py-3">
        <span>Limite de entrada</span>
        <input
          name="limit"
          type="time"
          defaultValue={settings.entry_limit_time?.slice(0, 5) ?? ''}
          className="rounded bg-surface-2 px-2 py-1"
        />
      </label>

      <label className="flex items-center justify-between rounded-xl bg-surface px-4 py-3">
        <span>Avisar (min antes)</span>
        <input
          name="warn"
          type="number"
          min={0}
          max={720}
          defaultValue={settings.warn_before_minutes}
          className="w-20 rounded bg-surface-2 px-2 py-1 text-right"
        />
      </label>

      <label className="flex items-center justify-between rounded-xl bg-surface px-4 py-3">
        <span>Destino padrão do saldo</span>
        <select name="target" defaultValue={settings.default_balance_target} className="rounded bg-surface-2 px-2 py-1">
          <option value="banco">Banco de horas</option>
          <option value="hora_extra">Hora extra</option>
        </select>
      </label>

      <button disabled={pending} className="rounded-xl bg-gold py-3 font-bold text-black">
        Salvar
      </button>
    </form>
  )
}
