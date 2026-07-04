# BaterPonto UX — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Melhorar a UX do BaterPonto — navegação de dia instantânea (dados já no cliente), metas de banco de horas configuráveis, saída prevista, faixa semanal, hora extra em R$, batidas nomeadas, tema vibrante e feedback otimista com toast.

**Architecture:** Mantém o server-first auditado do MVP. `hoje/page.tsx` continua Server Component (auth + `loadAllDays` + `loadSettings`) e entrega o mapa completo de dias já computado a um novo componente client `HojeClient`, que passa a ser dono da tela e troca de dia por estado local (0 ida ao servidor). Batidas seguem via Server Actions com atualização otimista; a revalidação existente renova as props. Regras novas ficam em módulos puros `src/lib/calculo/` testados com Vitest.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind v4, Supabase, Zod, Vitest, `lucide-react` (ícones).

**Spec:** `docs/superpowers/specs/2026-07-03-baterponto-ux-design.md`

**Convenções para o executor:**
- Prefixe comandos de terminal com `rtk` (ex.: `rtk npm run build`, `rtk vitest run`).
- Suíte atual: **40 testes**. Cada task pura soma testes; anote o novo total.
- Fuso: `America/Bahia` via `APP_TZ`. Nunca faça aritmética de data com `new Date()` fora de `tz.ts`.
- Commits em português.
- **Migration 0003:** a task cria o arquivo SQL; a aplicação no Supabase remoto é feita pelo orquestrador via Management API (mesmo método das migrations 0001/0002). O executor NÃO precisa de credenciais — só criar o arquivo e garantir o build.

---

## Estrutura de arquivos

```
Novos (puros, testados):
  src/lib/calculo/forecast.ts      + forecast.test.ts   — saída prevista
  src/lib/calculo/roles.ts         + roles.test.ts      — papéis das batidas
  src/lib/calculo/dinheiro.ts      + dinheiro.test.ts   — R$ de hora extra
  src/lib/calculo/goal.ts          + goal.test.ts       — progresso da meta de banco
  src/lib/day-view.ts                                   — buildEmptyDay (puro, client-safe)

Novos (UI):
  src/components/toast.tsx                              — provider + useToast
  src/components/hoje-client.tsx                        — dono da tela Hoje
  src/components/week-strip.tsx                         — faixa semanal
  src/components/goal-bar.tsx                           — barra da meta de banco

Modificados:
  supabase/migrations/0003_metas_e_salario.sql (novo arquivo)
  src/lib/types.ts                — Settings ganha 4 campos
  src/lib/actions/settings.ts     — schema ganha 4 campos
  src/components/settings-form.tsx— campos de meta e salário
  src/app/globals.css             — tema vibrante + keyframes
  src/app/(app)/layout.tsx        — ToastProvider
  src/components/metrics-header.tsx — aceita onPrev/onNext (client) além de hrefs
  src/components/day-live.tsx      — vira "DayProgress" com saída prevista + banco hoje
  src/components/punch-list.tsx    — papéis nomeados + ícones + otimista + animação
  src/components/punch-fab.tsx     — papel antecipado + otimista + toast
  src/app/(app)/hoje/page.tsx      — entrega mapa de dias ao HojeClient
  src/app/(app)/calendario/page.tsx — contribuição ao banco por dia + barra de meta
  src/app/(app)/mais/page.tsx      — hora extra em R$
```

---

### Task 1: `forecast.ts` — saída prevista (TDD)

**Files:**
- Create: `src/lib/calculo/forecast.ts`, `src/lib/calculo/forecast.test.ts`

- [ ] **Step 1: Escrever teste que falha — `src/lib/calculo/forecast.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { exitForecast } from './forecast'
import type { CalcPunch } from './types'

const p = (id: string, minutes: number, direction: 'entrada' | 'saida'): CalcPunch => ({
  id,
  minutes,
  direction,
})

describe('exitForecast', () => {
  it('jornada aberta simples: saída = agora + (meta - trabalhado)', () => {
    // entrou 08:00 (480), agora 12:00 (720) => trabalhou 240, meta 480 => faltam 240 => saída 16:00 (960)
    expect(exitForecast({ punches: [p('1', 480, 'entrada')], goalMinutes: 480, nowMinutes: 720 })).toBe(960)
  })

  it('considera intervalo já fechado', () => {
    // 08:00->12:00 (240) fechado; 13:00 entrou de novo, agora 14:00 => +60 = 300 trabalhado
    // faltam 180 => saída 14:00+180 = 17:00 (1020)
    const punches = [p('1', 480, 'entrada'), p('2', 720, 'saida'), p('3', 780, 'entrada')]
    expect(exitForecast({ punches, goalMinutes: 480, nowMinutes: 840 })).toBe(1020)
  })

  it('sem jornada aberta (nenhuma entrada) retorna null', () => {
    expect(exitForecast({ punches: [], goalMinutes: 480, nowMinutes: 600 })).toBeNull()
  })

  it('dia já fechado (última é saída) retorna null', () => {
    const punches = [p('1', 480, 'entrada'), p('2', 960, 'saida')]
    expect(exitForecast({ punches, goalMinutes: 480, nowMinutes: 1000 })).toBeNull()
  })

  it('meta já cumprida retorna null', () => {
    // entrou 08:00, agora 16:30 (990) => trabalhou 510 > meta 480
    expect(exitForecast({ punches: [p('1', 480, 'entrada')], goalMinutes: 480, nowMinutes: 990 })).toBeNull()
  })

  it('sequência quebrada retorna null', () => {
    const punches = [p('1', 480, 'entrada'), p('2', 500, 'entrada')]
    expect(exitForecast({ punches, goalMinutes: 480, nowMinutes: 600 })).toBeNull()
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `rtk vitest run src/lib/calculo/forecast.test.ts`
Expected: FAIL — `forecast.ts` não existe.

- [ ] **Step 3: Implementar `src/lib/calculo/forecast.ts`**

```ts
import { pairPunches } from './pairs'
import type { CalcPunch } from './types'

/**
 * Horário previsto de saída (minutos desde 00:00) para cumprir a meta,
 * dado que há uma jornada aberta agora. Retorna null quando:
 * - não há entrada aberta (nada a prever), ou
 * - a sequência é inconsistente, ou
 * - a meta já foi cumprida.
 */
export function exitForecast(input: {
  punches: CalcPunch[]
  goalMinutes: number
  nowMinutes: number
}): number | null {
  const { pairs, broken } = pairPunches(input.punches)
  if (broken) return null
  const open = pairs.find((pair) => pair.end === null)
  if (!open) return null

  let worked = 0
  for (const pair of pairs) {
    if (pair.end) worked += pair.end.minutes - pair.start.minutes
    else worked += Math.max(0, input.nowMinutes - pair.start.minutes)
  }

  const remaining = input.goalMinutes - worked
  if (remaining <= 0) return null
  return input.nowMinutes + remaining
}
```

- [ ] **Step 4: Rodar e ver passar; commit**

Run: `rtk vitest run src/lib/calculo/forecast.test.ts`
Expected: 6 passed.

```bash
rtk git add src/lib/calculo/forecast.ts src/lib/calculo/forecast.test.ts && rtk git commit -m "feat: calculo de saida prevista"
```

---

### Task 2: `roles.ts` — papéis das batidas (TDD)

**Files:**
- Create: `src/lib/calculo/roles.ts`, `src/lib/calculo/roles.test.ts`

- [ ] **Step 1: Escrever teste que falha — `src/lib/calculo/roles.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { punchRoles, roleLabel, roleActionLabel, nextRole } from './roles'

describe('roles', () => {
  it('atribui os 4 papéis nomeados às primeiras batidas', () => {
    expect(punchRoles(4)).toEqual(['entrada', 'inicio_almoco', 'fim_almoco', 'saida'])
  })

  it('dia incompleto nomeia só o que existe', () => {
    expect(punchRoles(2)).toEqual(['entrada', 'inicio_almoco'])
  })

  it('batidas além da 4ª viram extra', () => {
    expect(punchRoles(6)).toEqual(['entrada', 'inicio_almoco', 'fim_almoco', 'saida', 'extra', 'extra'])
  })

  it('roleLabel dá rótulo pt-BR', () => {
    expect(roleLabel('inicio_almoco')).toBe('Início do almoço')
    expect(roleLabel('extra')).toBe('Batida')
  })

  it('nextRole é o papel da próxima batida a registrar', () => {
    expect(nextRole(0)).toBe('entrada')
    expect(nextRole(2)).toBe('fim_almoco')
    expect(nextRole(4)).toBe('extra')
  })

  it('roleActionLabel dá o texto do botão bater agora', () => {
    expect(roleActionLabel('inicio_almoco')).toBe('Registrar início do almoço')
    expect(roleActionLabel('entrada')).toBe('Registrar entrada')
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `rtk vitest run src/lib/calculo/roles.test.ts`
Expected: FAIL — `roles.ts` não existe.

- [ ] **Step 3: Implementar `src/lib/calculo/roles.ts`**

```ts
export type PunchRole = 'entrada' | 'inicio_almoco' | 'fim_almoco' | 'saida' | 'extra'

const NAMED: PunchRole[] = ['entrada', 'inicio_almoco', 'fim_almoco', 'saida']

const LABELS: Record<PunchRole, string> = {
  entrada: 'Entrada',
  inicio_almoco: 'Início do almoço',
  fim_almoco: 'Fim do almoço',
  saida: 'Saída',
  extra: 'Batida',
}

/** Papéis das batidas do dia pela ordem: as 4 primeiras são nomeadas, o resto é extra. */
export function punchRoles(count: number): PunchRole[] {
  return Array.from({ length: count }, (_, i) => (i < 4 ? NAMED[i] : 'extra'))
}

/** Papel da próxima batida a registrar, dado quantas já existem. */
export function nextRole(count: number): PunchRole {
  return count < 4 ? NAMED[count] : 'extra'
}

export function roleLabel(role: PunchRole): string {
  return LABELS[role]
}

export function roleActionLabel(role: PunchRole): string {
  return `Registrar ${roleLabel(role).toLowerCase()}`
}
```

- [ ] **Step 4: Rodar e ver passar; commit**

Run: `rtk vitest run src/lib/calculo/roles.test.ts`
Expected: 6 passed.

```bash
rtk git add src/lib/calculo/roles.ts src/lib/calculo/roles.test.ts && rtk git commit -m "feat: papeis nomeados das batidas"
```

---

### Task 3: `dinheiro.ts` — hora extra em R$ (TDD)

**Files:**
- Create: `src/lib/calculo/dinheiro.ts`, `src/lib/calculo/dinheiro.test.ts`

- [ ] **Step 1: Escrever teste que falha — `src/lib/calculo/dinheiro.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { hourlyRateCents, overtimeValueCents, fmtBRL } from './dinheiro'

describe('dinheiro', () => {
  it('valor-hora = salário / 220 (CLT), em centavos', () => {
    // R$ 2.200,00 => 220000 centavos / 220 = 1000 centavos = R$ 10,00/h
    expect(hourlyRateCents(220000)).toBe(1000)
  })

  it('valor de 1h extra com 50% de adicional', () => {
    // 60 min a R$10/h * 1,5 = R$15,00 = 1500 centavos
    expect(overtimeValueCents(60, 220000, 50)).toBe(1500)
  })

  it('proporcional a minutos e arredonda em centavos', () => {
    // 45 min a R$10/h * 1,5 = 10*0.75*1.5 = R$11,25 = 1125
    expect(overtimeValueCents(45, 220000, 50)).toBe(1125)
  })

  it('minutos <= 0 valem zero', () => {
    expect(overtimeValueCents(0, 220000, 50)).toBe(0)
    expect(overtimeValueCents(-30, 220000, 50)).toBe(0)
  })

  it('fmtBRL formata centavos como moeda pt-BR', () => {
    expect(fmtBRL(6136)).toBe('R$ 61,36')
    expect(fmtBRL(0)).toBe('R$ 0,00')
    expect(fmtBRL(1500)).toBe('R$ 15,00')
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `rtk vitest run src/lib/calculo/dinheiro.test.ts`
Expected: FAIL — `dinheiro.ts` não existe.

- [ ] **Step 3: Implementar `src/lib/calculo/dinheiro.ts`**

```ts
/** Valor da hora em centavos: salário mensal (centavos) dividido por 220 (jornada CLT). */
export function hourlyRateCents(monthlySalaryCents: number): number {
  return Math.round(monthlySalaryCents / 220)
}

/** Valor a receber por `minutes` de hora extra, com adicional percentual. Só positivos. */
export function overtimeValueCents(
  minutes: number,
  monthlySalaryCents: number,
  overtimePercent: number
): number {
  if (minutes <= 0) return 0
  const rate = hourlyRateCents(monthlySalaryCents)
  return Math.round(rate * (minutes / 60) * (1 + overtimePercent / 100))
}

export function fmtBRL(cents: number): string {
  return 'R$ ' + (cents / 100).toFixed(2).replace('.', ',')
}
```

- [ ] **Step 4: Rodar e ver passar; commit**

Run: `rtk vitest run src/lib/calculo/dinheiro.test.ts`
Expected: 5 passed.

```bash
rtk git add src/lib/calculo/dinheiro.ts src/lib/calculo/dinheiro.test.ts && rtk git commit -m "feat: valores de hora extra em reais"
```

---

### Task 4: `goal.ts` — progresso da meta de banco (TDD)

**Files:**
- Create: `src/lib/calculo/goal.ts`, `src/lib/calculo/goal.test.ts`

- [ ] **Step 1: Escrever teste que falha — `src/lib/calculo/goal.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { bancoProgress, bancoHoje } from './goal'
import type { DayTotals } from './month'

const d = (
  date: string,
  saldoMinutes: number,
  target: 'banco' | 'hora_extra' = 'banco'
): DayTotals => ({
  date,
  saldoMinutes,
  workedMinutes: Math.max(0, saldoMinutes + 480),
  balanceTarget: target,
  inconsistent: false,
})

describe('bancoProgress', () => {
  const days: DayTotals[] = [d('2026-06-30', 60), d('2026-07-01', 30), d('2026-07-02', 45)]

  it('acumulado soma todos os meses', () => {
    const r = bancoProgress({ days, goalMinutes: 300, goalType: 'acumulado', month: '2026-07' })
    expect(r.current).toBe(135)
    expect(r.target).toBe(300)
    expect(r.pct).toBeCloseTo(0.45, 5)
  })

  it('mensal soma só o mês corrente', () => {
    const r = bancoProgress({ days, goalMinutes: 300, goalType: 'mensal', month: '2026-07' })
    expect(r.current).toBe(75) // 30 + 45
  })

  it('sem meta: target null e pct 0', () => {
    const r = bancoProgress({ days, goalMinutes: null, goalType: 'acumulado', month: '2026-07' })
    expect(r.target).toBeNull()
    expect(r.pct).toBe(0)
  })

  it('pct nunca passa de 1', () => {
    const r = bancoProgress({ days, goalMinutes: 60, goalType: 'acumulado', month: '2026-07' })
    expect(r.pct).toBe(1)
  })
})

describe('bancoHoje', () => {
  it('destino banco = saldo do dia', () => {
    expect(bancoHoje({ inconsistent: false, saldoMinutes: 31 }, 'banco')).toBe(31)
  })

  it('destino hora extra: só o déficit desconta do banco', () => {
    expect(bancoHoje({ inconsistent: false, saldoMinutes: 45 }, 'hora_extra')).toBe(0)
    expect(bancoHoje({ inconsistent: false, saldoMinutes: -30 }, 'hora_extra')).toBe(-30)
  })

  it('dia inconsistente contribui zero', () => {
    expect(bancoHoje({ inconsistent: true, saldoMinutes: 60 }, 'banco')).toBe(0)
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `rtk vitest run src/lib/calculo/goal.test.ts`
Expected: FAIL — `goal.ts` não existe.

- [ ] **Step 3: Implementar `src/lib/calculo/goal.ts`**

```ts
import { bancoTotal, type DayTotals } from './month'

export interface BancoProgress {
  current: number
  target: number | null
  pct: number
}

/** Progresso da meta de banco de horas. `mensal` conta só o mês corrente. */
export function bancoProgress(input: {
  days: DayTotals[]
  goalMinutes: number | null
  goalType: 'acumulado' | 'mensal'
  month: string // 'YYYY-MM'
}): BancoProgress {
  const scoped =
    input.goalType === 'mensal'
      ? input.days.filter((day) => day.date.startsWith(input.month))
      : input.days
  const current = bancoTotal(scoped)
  const target = input.goalMinutes
  const pct = target && target > 0 ? Math.max(0, Math.min(1, current / target)) : 0
  return { current, target, pct }
}

/** Contribuição de um dia ao banco (coerente com bancoTotal). */
export function bancoHoje(
  summary: { inconsistent: boolean; saldoMinutes: number },
  balanceTarget: 'banco' | 'hora_extra'
): number {
  if (summary.inconsistent) return 0
  return balanceTarget === 'banco' ? summary.saldoMinutes : Math.min(0, summary.saldoMinutes)
}
```

- [ ] **Step 4: Rodar e ver passar; commit**

Run: `rtk vitest run src/lib/calculo/goal.test.ts`
Expected: 7 passed.

```bash
rtk git add src/lib/calculo/goal.ts src/lib/calculo/goal.test.ts && rtk git commit -m "feat: progresso da meta de banco de horas"
```

---

### Task 5: Migration 0003 + Settings + action + form

**Files:**
- Create: `supabase/migrations/0003_metas_e_salario.sql`
- Modify: `src/lib/types.ts`, `src/lib/actions/settings.ts`, `src/components/settings-form.tsx`

- [ ] **Step 1: Criar `supabase/migrations/0003_metas_e_salario.sql`**

```sql
create type banco_goal_type as enum ('acumulado', 'mensal');

alter table public.settings
  add column banco_goal_minutes int check (banco_goal_minutes is null or banco_goal_minutes between 0 and 100000),
  add column banco_goal_type banco_goal_type not null default 'acumulado',
  add column monthly_salary_cents int check (monthly_salary_cents is null or monthly_salary_cents >= 0),
  add column overtime_percent int not null default 50 check (overtime_percent between 0 and 300);
```

- [ ] **Step 2: Estender `Settings` em `src/lib/types.ts`**

Adicione os 4 campos ao final da interface `Settings` (após `default_balance_target`):

```ts
export interface Settings {
  user_id: string
  daily_goal_minutes: number
  work_days: number[] // 0=dom ... 6=sáb
  entry_limit_time: string | null // 'HH:MM:SS'
  warn_before_minutes: number
  default_balance_target: BalanceTarget
  banco_goal_minutes: number | null
  banco_goal_type: 'acumulado' | 'mensal'
  monthly_salary_cents: number | null
  overtime_percent: number
}
```

- [ ] **Step 3: Estender o schema Zod em `src/lib/actions/settings.ts`**

Substitua o objeto `schema` por:

```ts
const schema = z.object({
  daily_goal_minutes: z.number().int().min(0).max(1440),
  work_days: z.array(z.number().int().min(0).max(6)).max(7),
  entry_limit_time: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .nullable(),
  warn_before_minutes: z.number().int().min(0).max(720),
  default_balance_target: z.enum(['banco', 'hora_extra']),
  banco_goal_minutes: z.number().int().min(0).max(100000).nullable(),
  banco_goal_type: z.enum(['acumulado', 'mensal']),
  monthly_salary_cents: z.number().int().min(0).nullable(),
  overtime_percent: z.number().int().min(0).max(300),
})
```

(O `upsert` usa `...parsed.data`, então os campos novos fluem sem mais mudanças.)

- [ ] **Step 4: Adicionar campos ao `src/components/settings-form.tsx`**

Substitua o arquivo inteiro por:

```tsx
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
```

- [ ] **Step 5: Build + commit**

Run: `rtk npm run build`
Expected: build OK (a migration remota será aplicada pelo orquestrador; o build não depende dela).

Run: `rtk vitest run`
Expected: os testes das Tasks 1–4 + 40 anteriores passando.

```bash
rtk git add -A && rtk git commit -m "feat: settings de meta de banco e salario (migration 0003)"
```

> **Nota para o orquestrador:** aplicar `0003_metas_e_salario.sql` no projeto Supabase `dxbvahmmamcqoclllbik` via Management API (mesmo método das migrations anteriores) antes do smoke test.

---

### Task 6: `lucide-react` + tema vibrante + `buildEmptyDay`

**Files:**
- Modify: `package.json` (dependência), `src/app/globals.css`
- Create: `src/lib/day-view.ts`

- [ ] **Step 1: Instalar `lucide-react`**

Run: `rtk npm install lucide-react`
Expected: instala sem erros.

- [ ] **Step 2: Tema vibrante + keyframes em `src/app/globals.css`**

Substitua o arquivo inteiro por:

```css
@import "tailwindcss";

@theme {
  --color-bg: #170d2b;
  --color-surface: #241542;
  --color-surface-2: #2f1c56;
  --color-header: #3b2273;
  --color-accent: #9a7118;
  --color-gold: #f5b70f;
  --color-positive: #4ade80;
  --color-negative: #fb7185;
  --color-muted: #a795c9;
}

body {
  background-color: #0d0719;
  color: #fff;
}

/* Tema vibrante */
.grad-header {
  background: linear-gradient(135deg, #4c2a94 0%, #2e1a5e 100%);
  box-shadow: 0 4px 16px rgba(76, 42, 148, 0.5);
}
.grad-card {
  background: linear-gradient(180deg, #2a1850 0%, #241542 100%);
  box-shadow: 0 3px 12px rgba(0, 0, 0, 0.5);
}
.glow-gold {
  box-shadow: 0 0 14px rgba(245, 183, 15, 0.55);
}
.glow-positive {
  text-shadow: 0 0 8px rgba(74, 222, 128, 0.6);
}

/* Animações de feedback */
@keyframes punch-in {
  0% { transform: scale(0.9); opacity: 0; }
  60% { transform: scale(1.03); }
  100% { transform: scale(1); opacity: 1; }
}
.animate-punch-in {
  animation: punch-in 0.32s ease-out;
}
@keyframes pop {
  0% { transform: scale(1); }
  50% { transform: scale(0.88); }
  100% { transform: scale(1); }
}
.animate-pop {
  animation: pop 0.18s ease-out;
}

/* Transição de deslize entre dias */
@keyframes slide-in-left {
  from { transform: translateX(18px); opacity: 0.4; }
  to { transform: translateX(0); opacity: 1; }
}
@keyframes slide-in-right {
  from { transform: translateX(-18px); opacity: 0.4; }
  to { transform: translateX(0); opacity: 1; }
}
.slide-left { animation: slide-in-left 0.2s ease-out; }
.slide-right { animation: slide-in-right 0.2s ease-out; }
```

- [ ] **Step 3: Criar `src/lib/day-view.ts` (puro, client-safe)**

```ts
import { summarizeDay } from '@/lib/calculo/day'
import { weekdayOf } from '@/lib/calculo/tz'
import type { DayComputed } from '@/lib/data'
import type { Settings } from '@/lib/types'

/** Constrói um DayComputed vazio (sem batidas) para um dia sem registro. Puro, sem I/O. */
export function buildEmptyDay(date: string, settings: Settings, today: string, nowMin: number): DayComputed {
  const isWorkDay = settings.work_days.includes(weekdayOf(date))
  const summary = summarizeDay({
    punches: [],
    isWorkDay,
    goalMinutes: settings.daily_goal_minutes,
    isToday: date === today,
    nowMinutes: nowMin,
  })
  return {
    date,
    isWorkDay,
    punches: [],
    summary,
    balanceTarget: settings.default_balance_target,
    tags: [],
    description: null,
  }
}
```

(Importa apenas tipos de `@/lib/data` — `import type` é apagado em runtime, então nenhum código server-only é puxado.)

- [ ] **Step 4: Build + commit**

Run: `rtk npm run build`
Expected: build OK.

```bash
rtk git add -A && rtk git commit -m "feat: lucide-react, tema vibrante e buildEmptyDay puro"
```

---

### Task 7: Toast provider

**Files:**
- Create: `src/components/toast.tsx`
- Modify: `src/app/(app)/layout.tsx`

- [ ] **Step 1: Criar `src/components/toast.tsx`**

```tsx
'use client'

import { createContext, useCallback, useContext, useRef, useState } from 'react'

type ToastVariant = 'success' | 'error'
interface ToastItem {
  id: number
  message: string
  variant: ToastVariant
}

const ToastContext = createContext<(message: string, variant?: ToastVariant) => void>(() => {})

export function useToast() {
  return useContext(ToastContext)
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const show = useCallback((message: string, variant: ToastVariant = 'success') => {
    const id = nextId.current++
    setToasts((current) => [...current, { id, message, variant }])
    setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 3000)
  }, [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed bottom-24 left-1/2 z-40 flex w-full max-w-[430px] -translate-x-1/2 flex-col items-center gap-2 px-4">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`animate-punch-in pointer-events-auto w-full rounded-xl px-4 py-3 text-center text-sm font-semibold shadow-lg ${
              toast.variant === 'error' ? 'bg-negative text-black' : 'bg-positive text-black'
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
```

- [ ] **Step 2: Envolver o app com `ToastProvider` em `src/app/(app)/layout.tsx`**

O arquivo atual é:

```tsx
import { redirect } from 'next/navigation'
import { BottomNav } from '@/components/bottom-nav'
import { createClient } from '@/lib/supabase/server'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Guard defensivo além do middleware: protege as rotas mesmo se o matcher mudar.
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return (
    <div className="pb-24">
      {children}
      <BottomNav />
    </div>
  )
}
```

Substitua por (importa e envolve com `ToastProvider`):

```tsx
import { redirect } from 'next/navigation'
import { BottomNav } from '@/components/bottom-nav'
import { ToastProvider } from '@/components/toast'
import { createClient } from '@/lib/supabase/server'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Guard defensivo além do middleware: protege as rotas mesmo se o matcher mudar.
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return (
    <ToastProvider>
      <div className="pb-24">
        {children}
        <BottomNav />
      </div>
    </ToastProvider>
  )
}
```

- [ ] **Step 3: Build + commit**

Run: `rtk npm run build`
Expected: build OK.

```bash
rtk git add -A && rtk git commit -m "feat: sistema de toast"
```

---

### Task 8: `MetricsHeader` aceita navegação client + `HojeClient` (navegação instantânea)

**Files:**
- Modify: `src/components/metrics-header.tsx`, `src/app/(app)/hoje/page.tsx`
- Create: `src/components/hoje-client.tsx`

Objetivo: mover a tela Hoje para um componente client dono do estado `currentDate`, trocando de dia sem servidor. Reaproveita os componentes-filho existentes (`DayLive`, `PunchList`, `BalanceTargetSelector`, `DayMeta`, `PunchFab`) sem alterá-los ainda.

- [ ] **Step 1: `MetricsHeader` aceita `onPrev`/`onNext` opcionais**

Arquivo atual usa `<Link href={prevHref}>`. Substitua `src/components/metrics-header.tsx` por:

```tsx
import Link from 'next/link'
import { fmtSigned, fmtHM } from '@/lib/calculo/format'

export function MetricsHeader({
  title,
  prevHref,
  nextHref,
  onPrev,
  onNext,
  totalMinutes,
  saldoLabel,
  saldoMinutes,
  bancoMinutes,
}: {
  title: string
  prevHref?: string
  nextHref?: string
  onPrev?: () => void
  onNext?: () => void
  totalMinutes: number
  saldoLabel: string
  saldoMinutes: number
  bancoMinutes: number
}) {
  const saldoColor = saldoMinutes < 0 ? 'text-negative' : 'text-positive'
  const bancoColor = bancoMinutes < 0 ? 'text-negative' : 'text-positive'
  const Prev = onPrev ? (
    <button onClick={onPrev} className="px-3 py-1 text-2xl" aria-label="Anterior">‹</button>
  ) : (
    <Link href={prevHref ?? '#'} className="px-3 py-1 text-2xl" aria-label="Anterior">‹</Link>
  )
  const Next = onNext ? (
    <button onClick={onNext} className="px-3 py-1 text-2xl" aria-label="Próximo">›</button>
  ) : (
    <Link href={nextHref ?? '#'} className="px-3 py-1 text-2xl" aria-label="Próximo">›</Link>
  )
  return (
    <header className="grad-header rounded-b-3xl px-4 pb-6 pt-4">
      <div className="flex items-center justify-between">
        {Prev}
        <h1 className="text-2xl font-semibold">{title}</h1>
        {Next}
      </div>
      <div className="mt-4 grid grid-cols-3 text-center">
        <div>
          <p className="text-sm text-muted">Total horas</p>
          <p className="text-xl font-bold">{fmtHM(totalMinutes)}</p>
        </div>
        <div>
          <p className="text-sm text-muted">{saldoLabel}</p>
          <p className={`text-xl font-bold ${saldoColor}`}>{fmtSigned(saldoMinutes)}</p>
        </div>
        <div>
          <p className="text-sm text-muted">Banco horas</p>
          <p className={`text-xl font-bold ${bancoColor}`}>{fmtSigned(bancoMinutes)}</p>
        </div>
      </div>
    </header>
  )
}
```

(Mudanças: `prevHref`/`nextHref` viram opcionais; `onPrev`/`onNext` novos; header ganha `grad-header`. Calendário e detalhado continuam passando hrefs — seguem funcionando.)

- [ ] **Step 2: Criar `src/components/hoje-client.tsx`**

```tsx
'use client'

import { useEffect, useRef, useState } from 'react'
import { MetricsHeader } from '@/components/metrics-header'
import { BalanceTargetSelector } from '@/components/balance-target'
import { DayLive } from '@/components/day-live'
import { DayMeta } from '@/components/day-meta'
import { PunchFab } from '@/components/punch-fab'
import { PunchList } from '@/components/punch-list'
import { bancoTotal, type DayTotals } from '@/lib/calculo/month'
import { addDays, weekdayOf } from '@/lib/calculo/tz'
import { parseHM } from '@/lib/calculo/format'
import { buildEmptyDay } from '@/lib/day-view'
import type { DayComputed } from '@/lib/data'
import type { Settings } from '@/lib/types'

const WEEKDAYS = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.']

function titleOf(date: string, today: string): string {
  if (date === today) return 'Hoje'
  const [y, m, d] = date.split('-')
  return `${WEEKDAYS[weekdayOf(date)]}, ${d}/${m}/${y.slice(2)}`
}

export function HojeClient({
  days,
  dayTotals,
  settings,
  today,
  initialDate,
}: {
  days: Record<string, DayComputed>
  dayTotals: DayTotals[]
  settings: Settings
  today: string
  initialDate: string
}) {
  const [currentDate, setCurrentDate] = useState(initialDate)

  // Mantém a URL sincronizada sem recarregar (links continuam compartilháveis).
  useEffect(() => {
    window.history.replaceState(null, '', `/hoje?date=${currentDate}`)
  }, [currentDate])

  const day = days[currentDate] ?? buildEmptyDay(currentDate, settings, today, 0)
  const banco = bancoTotal(dayTotals)
  const limitMinutes = settings.entry_limit_time ? parseHM(settings.entry_limit_time.slice(0, 5)) : null
  const goToday = useRef<() => void>(() => setCurrentDate(today))
  goToday.current = () => setCurrentDate(today)

  // Atalho: clicar na aba "Hoje" quando já está em /hoje volta ao dia atual.
  useEffect(() => {
    const handler = () => goToday.current()
    window.addEventListener('baterponto:go-today', handler)
    return () => window.removeEventListener('baterponto:go-today', handler)
  }, [])

  return (
    <main>
      <MetricsHeader
        title={titleOf(currentDate, today)}
        onPrev={() => setCurrentDate(addDays(currentDate, -1))}
        onNext={() => setCurrentDate(addDays(currentDate, 1))}
        totalMinutes={day.summary.workedMinutes}
        saldoLabel="Saldo do dia"
        saldoMinutes={day.summary.saldoMinutes}
        bancoMinutes={banco}
      />
      <div className="flex flex-col gap-4 p-4">
        <DayLive
          date={currentDate}
          punches={day.punches}
          isWorkDay={day.isWorkDay}
          goalMinutes={settings.daily_goal_minutes}
          limitMinutes={limitMinutes}
          warnBeforeMinutes={settings.warn_before_minutes}
        />
        <PunchList date={currentDate} punches={day.punches} />
        <BalanceTargetSelector date={currentDate} current={day.balanceTarget} />
        <DayMeta date={currentDate} tags={day.tags} description={day.description} />
      </div>
      <PunchFab date={currentDate} isToday={currentDate === today} />
    </main>
  )
}
```

- [ ] **Step 3: Simplificar `src/app/(app)/hoje/page.tsx` para entregar o mapa**

```tsx
import { HojeClient } from '@/components/hoje-client'
import { APP_TZ, todayLocal } from '@/lib/calculo/tz'
import { loadAllDays, loadSettings, toDayTotals, type DayComputed } from '@/lib/data'

export default async function HojePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  const params = await searchParams
  const today = todayLocal(APP_TZ)
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? '') ? params.date! : today

  const settings = await loadSettings()
  const daysMap = await loadAllDays(settings)
  const days: Record<string, DayComputed> = Object.fromEntries(daysMap)
  const dayTotals = toDayTotals(daysMap)

  return (
    <HojeClient days={days} dayTotals={dayTotals} settings={settings} today={today} initialDate={date} />
  )
}
```

(Requer `DayComputed` exportado de `@/lib/data` — ele já é `export interface DayComputed`.)

- [ ] **Step 4: Ligar o atalho da aba "Hoje" em `src/components/bottom-nav.tsx`**

O `bottom-nav.tsx` usa `<Link href={tab.href}>`. Para o item `/hoje`, quando já se está em `/hoje`, dispare o evento em vez de navegar. Localize o `.map` das abas e substitua o `<Link>` por um handler condicional. Substitua o corpo do `return` do componente `BottomNav` por:

```tsx
  return (
    <nav className="fixed bottom-0 left-1/2 z-20 w-full max-w-[430px] -translate-x-1/2 border-t border-surface-2 bg-bg">
      <div className="flex">
        {tabs.map((tab) => {
          const active = pathname.startsWith(tab.href)
          const onClick = (event: React.MouseEvent) => {
            if (tab.href === '/hoje' && pathname === '/hoje') {
              event.preventDefault()
              window.dispatchEvent(new Event('baterponto:go-today'))
            }
          }
          return (
            <Link
              key={tab.href}
              href={tab.href}
              onClick={onClick}
              className="flex flex-1 flex-col items-center gap-1 py-3 text-sm"
            >
              <span className={`rounded-full px-5 py-1 ${active ? 'bg-accent' : ''}`} aria-hidden>
                {tab.icon}
              </span>
              <span className={active ? 'font-semibold' : 'text-muted'}>{tab.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
```

- [ ] **Step 5: Verificar manualmente (se `.env.local` existir) + build**

Run: `rtk npm run build`
Expected: build OK; `/hoje` continua dinâmica.

Se `.env.local` existir: `rtk npm run dev`, abrir `/hoje`, conferir que as setas ‹ › trocam o dia **instantaneamente** (sem flash de carregamento) e a URL muda; bater/editar/excluir continua funcionando; clicar na aba "Hoje" após navegar volta ao dia atual.

- [ ] **Step 6: Commit**

```bash
rtk git add -A && rtk git commit -m "feat: HojeClient com navegacao de dia instantanea"
```

---

### Task 9: Faixa semanal (`WeekStrip`)

**Files:**
- Create: `src/components/week-strip.tsx`
- Modify: `src/components/hoje-client.tsx`

- [ ] **Step 1: Criar `src/components/week-strip.tsx`**

```tsx
'use client'

import { weekDates } from '@/lib/calculo/calendar'
import { fmtSigned } from '@/lib/calculo/format'
import { weekdayOf } from '@/lib/calculo/tz'
import { buildEmptyDay } from '@/lib/day-view'
import type { DayComputed } from '@/lib/data'
import type { Settings } from '@/lib/types'

const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

export function WeekStrip({
  days,
  settings,
  today,
  currentDate,
  onPick,
}: {
  days: Record<string, DayComputed>
  settings: Settings
  today: string
  currentDate: string
  onPick: (date: string) => void
}) {
  return (
    <div className="flex gap-1">
      {weekDates(currentDate).map((date) => {
        const day = days[date] ?? buildEmptyDay(date, settings, today, 0)
        const hasRecord = day.summary.hasRecord
        const saldo = hasRecord && !day.summary.inconsistent ? day.summary.saldoMinutes : null
        return (
          <button
            key={date}
            onClick={() => onPick(date)}
            className={`flex-1 rounded-lg py-1.5 text-center ${
              date === currentDate ? 'bg-accent' : 'bg-surface'
            } ${date === today ? 'outline outline-1 outline-gold' : ''}`}
          >
            <span className="block text-[10px] text-muted">{WD[weekdayOf(date)]}</span>
            <span className="block text-xs font-semibold">{date.slice(8)}</span>
            {day.summary.inconsistent ? (
              <span className="block text-[10px] text-negative">!</span>
            ) : saldo !== null ? (
              <span className={`block text-[10px] ${saldo < 0 ? 'text-negative' : 'text-positive'}`}>
                {fmtSigned(saldo)}
              </span>
            ) : (
              <span className="block text-[10px] text-muted">—</span>
            )}
          </button>
        )
      })}
    </div>
  )
}
```

- [ ] **Step 2: Inserir a faixa no `HojeClient`**

Em `src/components/hoje-client.tsx`, importe o componente e renderize logo após o `MetricsHeader`. Adicione o import:

```tsx
import { WeekStrip } from '@/components/week-strip'
```

E, dentro do `<div className="flex flex-col gap-4 p-4">`, como primeiro filho (antes do `<DayLive .../>`):

```tsx
        <WeekStrip
          days={days}
          settings={settings}
          today={today}
          currentDate={currentDate}
          onPick={setCurrentDate}
        />
```

- [ ] **Step 3: Verificar + build**

Run: `rtk npm run build`
Expected: build OK.

Se `.env.local` existir: a faixa dom–sáb aparece sob o cabeçalho, hoje contornado em dourado, e clicar numa célula troca o dia instantaneamente.

- [ ] **Step 4: Commit**

```bash
rtk git add -A && rtk git commit -m "feat: faixa semanal na tela Hoje"
```

---

### Task 10: Barra de meta + saída prevista + banco hoje (`GoalBar` + `DayLive`→progresso)

**Files:**
- Create: `src/components/goal-bar.tsx`
- Modify: `src/components/day-live.tsx`, `src/components/hoje-client.tsx`

- [ ] **Step 1: Criar `src/components/goal-bar.tsx`**

```tsx
'use client'

import Link from 'next/link'
import { fmtHM, fmtSigned } from '@/lib/calculo/format'
import type { BancoProgress } from '@/lib/calculo/goal'

export function GoalBar({ progress, bancoHojeMinutes }: { progress: BancoProgress; bancoHojeMinutes: number }) {
  if (progress.target === null) {
    return (
      <Link href="/mais" className="grad-card block rounded-xl px-4 py-3 text-center text-sm font-semibold text-gold">
        Defina sua meta de banco de horas →
      </Link>
    )
  }
  const pct = Math.round(progress.pct * 100)
  return (
    <div className="grad-card rounded-xl px-4 py-3">
      <div className="flex items-center justify-between text-sm font-semibold">
        <span>Banco {fmtHM(progress.current)} / {fmtHM(progress.target)}</span>
        <span>{pct}%</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
        <div className="glow-gold h-full bg-gold" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-center text-xs text-muted">
        Banco hoje: <span className={bancoHojeMinutes < 0 ? 'text-negative' : 'text-positive'}>{fmtSigned(bancoHojeMinutes)}</span>
      </p>
    </div>
  )
}
```

- [ ] **Step 2: `DayLive` ganha o chip de saída prevista**

Substitua `src/components/day-live.tsx` por (adiciona `exitForecast` e o chip; mantém banner de limite e barra de progresso do dia):

```tsx
'use client'

import { useEffect, useState } from 'react'
import { summarizeDay } from '@/lib/calculo/day'
import { entryLimitStatus } from '@/lib/calculo/entry-limit'
import { exitForecast } from '@/lib/calculo/forecast'
import { fmtHM } from '@/lib/calculo/format'
import { APP_TZ, nowMinutesLocal, todayLocal } from '@/lib/calculo/tz'
import type { PunchView } from '@/lib/data'

export function DayLive({
  date,
  punches,
  isWorkDay,
  goalMinutes,
  limitMinutes,
  warnBeforeMinutes,
}: {
  date: string
  punches: PunchView[]
  isWorkDay: boolean
  goalMinutes: number
  limitMinutes: number | null
  warnBeforeMinutes: number
}) {
  // new Date() no estado inicial: pequena divergência SSR/cliente é aceitável aqui —
  // só afeta texto derivado e se autocorrige no primeiro tick de 30s.
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const isToday = todayLocal(APP_TZ, now) === date
  const nowMinutes = nowMinutesLocal(APP_TZ, now)
  const summary = summarizeDay({ punches, isWorkDay, goalMinutes, isToday, nowMinutes })
  const hasEntry = punches.some((punch) => punch.direction === 'entrada')
  const limit = isToday
    ? entryLimitStatus({ nowMinutes, limitMinutes, warnBeforeMinutes, hasEntry, isWorkDay })
    : { kind: 'none' as const }
  const pct = Math.round(summary.progress * 10000) / 100
  const exit = isToday && summary.inProgress ? exitForecast({ punches, goalMinutes, nowMinutes }) : null

  return (
    <div className="flex flex-col gap-3">
      {limit.kind === 'warning' && (
        <p className="rounded-xl bg-gold/20 px-4 py-3 text-sm font-semibold text-gold">
          ⚠️ Faltam {limit.minutesLeft} min para o limite de entrada
        </p>
      )}
      {limit.kind === 'late' && (
        <p className="rounded-xl bg-negative/20 px-4 py-3 text-sm font-semibold text-negative">
          ⏰ Limite de entrada ultrapassado há {limit.minutesLate} min
        </p>
      )}
      {summary.inconsistent && (
        <p className="rounded-xl bg-negative/20 px-4 py-3 text-sm font-semibold text-negative">
          Dia inconsistente: corrija as batidas para entrar no banco de horas
        </p>
      )}
      <div className="grad-card rounded-xl px-4 py-3">
        <div className="flex items-center justify-between text-sm font-semibold">
          <span>Faltam: {fmtHM(summary.remainingMinutes)}</span>
          <span>{pct.toFixed(2)}%</span>
          <span>Meta: {fmtHM(goalMinutes)}</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full bg-positive" style={{ width: `${pct}%` }} />
        </div>
        {isToday && summary.inProgress && (
          <p className="mt-2 text-center text-sm font-semibold text-gold">
            {exit !== null ? `🕔 Saída prevista ${fmtHM(exit)}` : '✓ Meta cumprida'}
          </p>
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 3: Renderizar `GoalBar` no `HojeClient`**

Em `src/components/hoje-client.tsx`:

Adicione os imports:
```tsx
import { GoalBar } from '@/components/goal-bar'
import { bancoProgress, bancoHoje } from '@/lib/calculo/goal'
```
E altere a linha de import de tz existente (`import { addDays, weekdayOf } from '@/lib/calculo/tz'`) para incluir `monthOf`:
```tsx
import { addDays, monthOf, weekdayOf } from '@/lib/calculo/tz'
```

Antes do `return`, calcule o progresso:
```tsx
  const progress = bancoProgress({
    days: dayTotals,
    goalMinutes: settings.banco_goal_minutes,
    goalType: settings.banco_goal_type,
    month: monthOf(currentDate),
  })
  const bancoHojeMinutes = bancoHoje(day.summary, day.balanceTarget)
```

E renderize a `GoalBar` logo após a `WeekStrip` (antes do `DayLive`):
```tsx
        <GoalBar progress={progress} bancoHojeMinutes={bancoHojeMinutes} />
```

- [ ] **Step 4: Verificar + build**

Run: `rtk npm run build`
Expected: build OK.

Se `.env.local` existir: com meta definida em /mais, a barra mostra `Banco X / Y · Z%` e "Banco hoje"; sem meta, aparece o convite. Em jornada aberta, surge "🕔 Saída prevista HH:MM"; ao cumprir a meta, "✓ Meta cumprida".

- [ ] **Step 5: Commit**

```bash
rtk git add -A && rtk git commit -m "feat: barra de meta de banco, banco hoje e saida prevista"
```

---

### Task 11: Batidas nomeadas com ícones (`PunchList` + `PunchFab`)

**Files:**
- Modify: `src/components/punch-list.tsx`, `src/components/punch-fab.tsx`

- [ ] **Step 1: `PunchList` com papéis nomeados e ícones**

Substitua `src/components/punch-list.tsx` por:

```tsx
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
```

- [ ] **Step 2: `PunchFab` antecipa o papel da próxima batida**

Substitua `src/components/punch-fab.tsx` por:

```tsx
'use client'

import { useState, useTransition } from 'react'
import { Plus } from 'lucide-react'
import { addPunch, punchNow } from '@/lib/actions/punches'
import { nextRole, roleActionLabel } from '@/lib/calculo/roles'

export function PunchFab({ date, isToday, punchCount }: { date: string; isToday: boolean; punchCount: number }) {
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
                    const result = await punchNow(date)
                    setError(result.ok ? null : (result.error ?? 'erro'))
                    if (result.ok) setOpen(false)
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
```

- [ ] **Step 3: Passar `punchCount` no `HojeClient`**

Em `src/components/hoje-client.tsx`, altere a renderização do FAB:

```tsx
      <PunchFab date={currentDate} isToday={currentDate === today} punchCount={day.punches.length} />
```

- [ ] **Step 4: Verificar + build**

Run: `rtk npm run build`
Expected: build OK.

Se `.env.local` existir: cada batida mostra rótulo (Entrada, Início do almoço, Fim do almoço, Saída) e ícone; o botão "Bater agora" mostra "Registrar início do almoço" conforme a próxima batida.

- [ ] **Step 5: Commit**

```bash
rtk git add -A && rtk git commit -m "feat: batidas nomeadas com icones e papel antecipado no FAB"
```

---

### Task 12: Batida otimista + toast + animação celebratória

**Files:**
- Modify: `src/components/hoje-client.tsx`, `src/components/punch-fab.tsx`, `src/components/punch-list.tsx`

Objetivo: ao bater, a batida aparece na hora (otimista), com toast de sucesso/erro. Usamos `useOptimistic` no `HojeClient` para a lista do dia atual.

- [ ] **Step 1: Estado otimista de batidas no `HojeClient`**

Em `src/components/hoje-client.tsx`:

Adicione imports:
```tsx
import { useOptimistic } from 'react'
import { useToast } from '@/components/toast'
import type { PunchView } from '@/lib/data'
```

Dentro do componente, após calcular `day`, crie uma lista otimista das batidas do dia atual e um `addOptimistic`:
```tsx
  const showToast = useToast()
  const [optimisticPunches, addOptimisticPunch] = useOptimistic(
    day.punches,
    (current: PunchView[], punch: PunchView) => [...current, punch].sort((a, b) => a.minutes - b.minutes)
  )
```

Passe `optimisticPunches` (em vez de `day.punches`) para `DayLive` e `PunchList`, e passe os novos handlers para o `PunchFab`:
```tsx
        <DayLive
          date={currentDate}
          punches={optimisticPunches}
          isWorkDay={day.isWorkDay}
          goalMinutes={settings.daily_goal_minutes}
          limitMinutes={limitMinutes}
          warnBeforeMinutes={settings.warn_before_minutes}
        />
        <PunchList date={currentDate} punches={optimisticPunches} />
```
```tsx
      <PunchFab
        date={currentDate}
        isToday={currentDate === today}
        punchCount={optimisticPunches.length}
        onOptimistic={addOptimisticPunch}
        onToast={showToast}
      />
```

Atualize também a `GoalBar`/`WeekStrip` para continuarem usando `day`/`dayTotals` (não precisam do otimista). O `bancoHojeMinutes` pode continuar sobre `day.summary` (o valor final chega na revalidação).

- [ ] **Step 2: `PunchFab` aciona otimista + toast**

Em `src/components/punch-fab.tsx`, estenda as props e use os callbacks. Altere a assinatura:

```tsx
import type { PunchView } from '@/lib/data'
import { parseHM } from '@/lib/calculo/format'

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
```

No handler do "Bater agora", antes de chamar `punchNow`, adicione a batida otimista (direção alternada pela paridade, igual ao servidor) e mostre toast conforme o resultado:

```tsx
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
```

No handler do "Adicionar manualmente", faça o mesmo — batida otimista pela hora digitada e toast:

```tsx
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
```

(O `useOptimistic` reverte sozinho a batida temporária quando a action termina e o React reconcilia com as props revalidadas — em caso de erro, a batida some.)

- [ ] **Step 3: Animação de "pop" no card já vem do `animate-punch-in`**

Os cards de batida já receberam `animate-punch-in` na Task 11. Nada a fazer aqui além de confirmar que a batida otimista entra com a animação.

- [ ] **Step 4: Verificar + build**

Run: `rtk npm run build`
Expected: build OK.

Se `.env.local` existir: bater ponto faz a batida aparecer imediatamente com animação e toast verde; forçar erro (ex.: bater duas vezes no mesmo minuto) reverte e mostra toast vermelho.

- [ ] **Step 5: Commit**

```bash
rtk git add -A && rtk git commit -m "feat: batida otimista com toast e animacao"
```

---

### Task 13: Swipe entre dias + transição de deslize

**Files:**
- Modify: `src/components/hoje-client.tsx`

- [ ] **Step 1: Adicionar gesto de swipe e classe de transição**

Em `src/components/hoje-client.tsx`:

Adicione um estado de direção e refs de toque. Após `const [currentDate, setCurrentDate] = useState(initialDate)`:

```tsx
  const [slide, setSlide] = useState<'left' | 'right' | null>(null)
  const touchStartX = useRef<number | null>(null)

  function goToDate(next: string, dir: 'left' | 'right') {
    setSlide(dir)
    setCurrentDate(next)
  }
```

(garanta o import de `useRef` — já está importado na Task 8.)

Troque os handlers das setas para usar `goToDate`:
```tsx
        onPrev={() => goToDate(addDays(currentDate, -1), 'right')}
        onNext={() => goToDate(addDays(currentDate, 1), 'left')}
```

Envolva o conteúdo (`<div className="flex flex-col gap-4 p-4">`) com handlers de toque e a classe de deslize. Substitua a abertura dessa `div` por:

```tsx
      <div
        key={currentDate}
        className={`flex flex-col gap-4 p-4 ${slide === 'left' ? 'slide-left' : slide === 'right' ? 'slide-right' : ''}`}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0].clientX
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return
          const dx = e.changedTouches[0].clientX - touchStartX.current
          touchStartX.current = null
          if (dx <= -60) goToDate(addDays(currentDate, 1), 'left')
          else if (dx >= 60) goToDate(addDays(currentDate, -1), 'right')
        }}
      >
```

(O `key={currentDate}` reinicia a animação a cada troca de dia. O `WeekStrip.onPick` pode continuar chamando `setCurrentDate` direto — sem animação de deslize, o que é aceitável para clique.)

- [ ] **Step 2: Verificar + build**

Run: `rtk npm run build`
Expected: build OK.

Se `.env.local` existir (idealmente testar em viewport mobile do navegador): arrastar para a esquerda avança o dia, para a direita retrocede; o conteúdo desliza suavemente.

- [ ] **Step 3: Commit**

```bash
rtk git add -A && rtk git commit -m "feat: swipe entre dias com transicao de deslize"
```

---

### Task 14: Hora extra em R$ no Hoje e no /mais

**Files:**
- Modify: `src/components/hoje-client.tsx`, `src/app/(app)/mais/page.tsx`

- [ ] **Step 1: Linha de hora extra do dia no `HojeClient`**

Em `src/components/hoje-client.tsx`:

Adicione imports:
```tsx
import { overtimeValueCents, fmtBRL } from '@/lib/calculo/dinheiro'
```

Antes do `return`, calcule o valor do dia (só quando destino = hora_extra, saldo positivo, salário informado):
```tsx
  const overtimeToday =
    day.balanceTarget === 'hora_extra' && !day.summary.inconsistent && day.summary.saldoMinutes > 0 && settings.monthly_salary_cents
      ? overtimeValueCents(day.summary.saldoMinutes, settings.monthly_salary_cents, settings.overtime_percent)
      : null
```

Renderize logo após o `<BalanceTargetSelector .../>`:
```tsx
        {overtimeToday !== null && (
          <p className="grad-card rounded-xl px-4 py-3 text-center text-sm font-semibold">
            Hora extra do dia: <span className="text-positive">{fmtHM(day.summary.saldoMinutes)}</span> ·{' '}
            <span className="text-gold">{fmtBRL(overtimeToday)}</span>
          </p>
        )}
```

Garanta o import de `fmtHM` no `HojeClient` (já importado de `@/lib/calculo/format` via `parseHM` — adicione `fmtHM` ao mesmo import: `import { fmtHM, parseHM } from '@/lib/calculo/format'`).

- [ ] **Step 2: Total de hora extra em R$ no `/mais`**

O `mais/page.tsx` atual mostra `horaExtraTotal` como HH:MM. Substitua-o por (adiciona o valor em R$ quando há salário):

```tsx
import { SettingsForm } from '@/components/settings-form'
import { signOut } from '@/lib/actions/auth'
import { fmtHM, fmtSigned } from '@/lib/calculo/format'
import { bancoTotal, horaExtraTotal } from '@/lib/calculo/month'
import { overtimeValueCents, fmtBRL } from '@/lib/calculo/dinheiro'
import { loadAllDays, loadSettings, toDayTotals } from '@/lib/data'

export default async function MaisPage() {
  const settings = await loadSettings()
  const days = await loadAllDays(settings)
  const totals = toDayTotals(days)
  const overtimeMinutes = horaExtraTotal(totals)
  const overtimeCents = settings.monthly_salary_cents
    ? overtimeValueCents(overtimeMinutes, settings.monthly_salary_cents, settings.overtime_percent)
    : null

  return (
    <main>
      <header className="grad-header rounded-b-3xl px-4 pb-6 pt-4">
        <h1 className="text-center text-2xl font-semibold">Mais</h1>
        <div className="mt-4 grid grid-cols-2 text-center">
          <div>
            <p className="text-sm text-muted">Banco de horas</p>
            <p className="text-xl font-bold text-positive">{fmtSigned(bancoTotal(totals))}</p>
          </div>
          <div>
            <p className="text-sm text-muted">Hora extra acumulada</p>
            <p className="text-xl font-bold text-gold">{fmtHM(overtimeMinutes)}</p>
            {overtimeCents !== null && <p className="text-sm text-gold">{fmtBRL(overtimeCents)} a receber</p>}
          </div>
        </div>
      </header>
      <div className="flex flex-col gap-4 p-4">
        <SettingsForm settings={settings} />
        <form action={signOut}>
          <button className="w-full rounded-xl bg-surface py-3 font-semibold text-negative">
            Sair da conta
          </button>
        </form>
      </div>
    </main>
  )
}
```

- [ ] **Step 3: Verificar + build**

Run: `rtk npm run build`
Expected: build OK.

Se `.env.local` existir: com salário definido, /mais mostra "R$ X a receber" sob a hora extra; num dia com destino hora extra e saldo positivo, o Hoje mostra a linha "Hora extra do dia".

- [ ] **Step 4: Commit**

```bash
rtk git add -A && rtk git commit -m "feat: valores de hora extra em reais no Hoje e no Mais"
```

---

### Task 15: Calendário — contribuição ao banco por dia + barra de meta + tema

**Files:**
- Modify: `src/app/(app)/calendario/page.tsx`

- [ ] **Step 1: Mostrar contribuição ao banco por célula e barra de meta**

Em `src/app/(app)/calendario/page.tsx`:

Adicione imports (no topo, junto aos existentes):
```tsx
import { bancoProgress, bancoHoje } from '@/lib/calculo/goal'
import { fmtHM } from '@/lib/calculo/format'
```
(Confirme que `fmtSigned` já é importado; se `fmtHM` já estiver no mesmo import de `format`, apenas garanta ambos.)

Após calcular `days`, `totals` e `banco`, adicione o progresso da meta:
```tsx
  const progress = bancoProgress({
    days: totals,
    goalMinutes: settings.banco_goal_minutes,
    goalType: settings.banco_goal_type,
    month,
  })
```

Logo após o `<MetricsHeader .../>` (antes do bloco `<div className="p-4">`), insira a barra de meta quando houver alvo:
```tsx
      {progress.target !== null && (
        <div className="grad-card mx-4 mt-3 rounded-xl px-4 py-2">
          <div className="flex items-center justify-between text-sm font-semibold">
            <span>Meta banco {fmtHM(progress.current)} / {fmtHM(progress.target)}</span>
            <span>{Math.round(progress.pct * 100)}%</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2">
            <div className="glow-gold h-full bg-gold" style={{ width: `${Math.round(progress.pct * 100)}%` }} />
          </div>
        </div>
      )}
```

Na renderização das células do mês (grade), a célula hoje mostra `fmtSigned(saldo)`. Troque o valor exibido pela **contribuição ao banco** e pinte de dourado quando o dia é hora extra positiva. Localize, dentro do `.map` de células com registro, o trecho que renderiza o saldo:
```tsx
                    {saldo !== null && !day?.summary.inconsistent && (
                      <p className={`mt-1 text-sm ${saldo < 0 ? 'text-negative' : 'text-positive'}`}>
                        {fmtSigned(saldo)}
                      </p>
                    )}
```
Substitua por (usa `bancoHoje` para o valor e dourado para dia de hora extra positiva):
```tsx
                    {day && day.summary.hasRecord && !day.summary.inconsistent && (
                      (() => {
                        const contrib = bancoHoje(day.summary, day.balanceTarget)
                        const isOvertime = day.balanceTarget === 'hora_extra' && day.summary.saldoMinutes > 0
                        return (
                          <p className={`mt-1 text-sm ${isOvertime ? 'text-gold' : contrib < 0 ? 'text-negative' : 'text-positive'}`}>
                            {isOvertime ? fmtSigned(day.summary.saldoMinutes) : fmtSigned(contrib)}
                          </p>
                        )
                      })()
                    )}
```

(Se o arquivo definir `saldo` só para esse trecho e ele ficar sem uso, remova a linha `const saldo = ...` correspondente para o build não acusar variável não utilizada. Verifique no build.)

- [ ] **Step 2: Verificar + build**

Run: `rtk npm run build`
Expected: build OK (corrija variáveis não usadas se o TS/lint apontar).

Se `.env.local` existir: cada dia do calendário mostra a contribuição ao banco; dias de hora extra positiva ficam dourados; com meta definida, aparece a barra de progresso sob o cabeçalho.

- [ ] **Step 3: Commit**

```bash
rtk git add -A && rtk git commit -m "feat: calendario com contribuicao ao banco, meta e destaque de hora extra"
```

---

### Task 16: Verificação final + revisão

- [ ] **Step 1: Suíte + build**

Run: `rtk vitest run`
Expected: 40 (MVP) + 6 (forecast) + 6 (roles) + 5 (dinheiro) + 7 (goal) = **64 testes** passando.

Run: `rtk npm run build`
Expected: build sem erros.

- [ ] **Step 2: Aplicar migration 0003 (orquestrador) e smoke test**

Aplicar `supabase/migrations/0003_metas_e_salario.sql` no Supabase remoto (Management API, como as anteriores). Depois, com `rtk npm run dev`:
1. /mais: definir meta de banco (ex.: 40:00, acumulado), salário (ex.: 3000,00) e adicional 50% → salvar.
2. /hoje: barra de meta mostra Banco X / 40:00 e "Banco hoje"; navegação de dia por setas/faixa/swipe é instantânea; aba "Hoje" volta ao dia atual.
3. Bater ponto: batida aparece na hora com animação + toast; papéis nomeados corretos; "Bater agora" mostra o próximo papel.
4. Jornada aberta: "🕔 Saída prevista"; ao cumprir a meta, "✓ Meta cumprida".
5. Dia com destino hora extra e saldo positivo: linha "Hora extra do dia · R$"; /mais mostra "R$ a receber".
6. Calendário: contribuição ao banco por dia, dourado em hora extra, barra de meta no topo.

- [ ] **Step 3: Commit final**

```bash
rtk git add -A && rtk git commit -m "chore: verificacao final das melhorias de UX"
```

---

## Fora deste plano (fase 2)

- Meta de banco com prazo/data limite (mostrar quanto falta por dia útil).
- Web Push do limite de entrada.
- Gráfico de evolução do saldo.
