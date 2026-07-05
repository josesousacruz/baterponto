'use client'

import { useState, useTransition } from 'react'
import { useToast } from '@/components/toast'
import { updateSettings } from '@/lib/actions/settings'
import { fmtHM, parseHM } from '@/lib/calculo/format'
import { dailyGoalFromSchedule } from '@/lib/calculo/schedule'
import type { Settings } from '@/lib/types'

const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

function centsToReais(cents: number | null): string {
  return cents === null ? '' : (cents / 100).toFixed(2)
}

export function SettingsForm({ settings }: { settings: Settings }) {
  const [workDays, setWorkDays] = useState<number[]>(settings.work_days)
  const [start, setStart] = useState(settings.scheduled_start.slice(0, 5))
  const [end, setEnd] = useState(settings.scheduled_end.slice(0, 5))
  const [lunch, setLunch] = useState<number>(settings.lunch_minutes)
  const [pending, startTransition] = useTransition()
  const showToast = useToast()

  const startMin = parseHM(start)
  const endMin = parseHM(end)
  const metaPreview =
    startMin !== null && endMin !== null && endMin > startMin
      ? dailyGoalFromSchedule(startMin, endMin, lunch)
      : null

  return (
    <form
      className="flex flex-col gap-4"
      action={(formData) => {
        startTransition(async () => {
          const bancoRaw = String(formData.get('banco_goal') ?? '')
          const bancoMinutes = bancoRaw ? parseHM(bancoRaw) : null
          if (bancoRaw && bancoMinutes === null) {
            showToast('Meta de banco inválida', 'error')
            return
          }
          const salaryRaw = String(formData.get('salary') ?? '').replace(',', '.').trim()
          const salaryCents = salaryRaw ? Math.round(Number(salaryRaw) * 100) : null
          if (salaryRaw && (salaryCents === null || Number.isNaN(salaryCents) || salaryCents < 0)) {
            showToast('Salário inválido', 'error')
            return
          }
          const result = await updateSettings({
            scheduled_start: start,
            scheduled_end: end,
            lunch_minutes: lunch,
            work_days: workDays,
            warn_before_minutes: Number(formData.get('warn') ?? 30),
            banco_goal_minutes: bancoMinutes,
            banco_goal_type: formData.get('banco_type') === 'mensal' ? 'mensal' : 'acumulado',
            monthly_salary_cents: salaryCents,
            overtime_percent: Number(formData.get('overtime') ?? 50),
          })
          showToast(
            result.ok ? 'Configurações salvas ✓' : (result.error ?? 'Erro ao salvar'),
            result.ok ? 'success' : 'error'
          )
        })
      }}
    >
      <div className="rounded-xl bg-surface px-4 py-3">
        <p className="mb-2 font-semibold">Jornada prevista</p>
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted">Entrada</span>
          <input
            type="time"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            required
            className="rounded bg-surface-2 px-2 py-1"
          />
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-sm text-muted">Saída</span>
          <input
            type="time"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            required
            className="rounded bg-surface-2 px-2 py-1"
          />
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-sm text-muted">Almoço (min)</span>
          <input
            type="number"
            min={0}
            max={480}
            value={lunch}
            onChange={(e) => setLunch(Number(e.target.value))}
            className="w-20 rounded bg-surface-2 px-2 py-1 text-right"
          />
        </div>
        <p className="mt-2 text-center text-xs text-muted">
          Meta do dia:{' '}
          <span className="font-semibold text-gold">{metaPreview !== null ? fmtHM(metaPreview) : '—'}</span>
          {'  ·  '}entrada após {start || '--:--'} conta atraso, saída após {end || '--:--'} conta hora extra
        </p>
      </div>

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
        <span>Avisar atraso (min antes)</span>
        <input
          name="warn"
          type="number"
          min={0}
          max={720}
          defaultValue={settings.warn_before_minutes}
          className="w-20 rounded bg-surface-2 px-2 py-1 text-right"
        />
      </label>

      <button disabled={pending} className="rounded-xl bg-gold py-3 font-bold text-black">
        Salvar
      </button>
    </form>
  )
}
