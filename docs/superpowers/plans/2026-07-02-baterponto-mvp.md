# BaterPonto MVP — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web app de controle de ponto pessoal (réplica fiel do app mobile, tema roxo escuro) com batidas entrada/saída, saldo vs meta, banco de horas, hora extra, calendário, visão detalhada e aviso de limite de atraso na entrada.

**Architecture:** Next.js 15 App Router com Server Components para leitura e Server Actions (Zod) para escrita; Supabase para Auth e Postgres com RLS; toda regra de negócio em `src/lib/calculo/` como funções puras testadas com Vitest; PWA com layout mobile (~430px) centralizado.

**Tech Stack:** Next.js 15, React 19, TypeScript, Tailwind CSS v4, Supabase (@supabase/ssr), Zod, Vitest.

**Spec:** `docs/superpowers/specs/2026-07-02-baterponto-design.md`

**Convenções para o executor:**
- Prefixe todos os comandos de terminal com `rtk` (ex.: `rtk npm run build`, `rtk git commit ...`).
- Fuso do usuário: `America/Bahia` (sem horário de verão). Constante `APP_TZ`.
- Commits em português, um por tarefa concluída no mínimo.

---

## Estrutura de arquivos (visão geral)

```
BaterPonto/
├── package.json / tsconfig.json / next.config.ts / postcss.config.mjs / vitest.config.ts / .gitignore / .env.example
├── supabase/migrations/0001_initial.sql
├── public/icon.svg / public/sw.js
└── src/
    ├── middleware.ts
    ├── app/
    │   ├── layout.tsx / globals.css / manifest.ts / page.tsx (redirect → /hoje)
    │   ├── login/page.tsx / login/actions.ts
    │   └── (app)/
    │       ├── layout.tsx            (guard de auth + nav inferior)
    │       ├── hoje/page.tsx
    │       ├── calendario/page.tsx
    │       ├── detalhado/page.tsx
    │       └── mais/page.tsx
    ├── components/
    │   ├── bottom-nav.tsx / metrics-header.tsx / sw-register.tsx
    │   ├── day-live.tsx / punch-list.tsx / punch-fab.tsx / balance-target.tsx
    │   └── settings-form.tsx
    └── lib/
        ├── types.ts                  (tipos das linhas do banco)
        ├── data.ts                   (queries server-side + montagem dos dias)
        ├── supabase/client.ts / server.ts / middleware.ts
        ├── actions/punches.ts / day-records.ts / settings.ts / auth.ts
        └── calculo/                  (funções puras + testes colocalizados)
            ├── types.ts / pairs.ts / day.ts / month.ts / format.ts / tz.ts / entry-limit.ts / calendar.ts
            └── *.test.ts
```

---

### Task 1: Scaffold do projeto

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `.gitignore`, `.env.example`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`

- [ ] **Step 1: Criar `package.json`**

```json
{
  "name": "baterponto",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "@supabase/ssr": "^0.6.1",
    "@supabase/supabase-js": "^2.47.10",
    "next": "^15.3.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "zod": "^3.24.1"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "^4.1.0",
    "@types/node": "^22.10.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "tailwindcss": "^4.1.0",
    "typescript": "^5.8.0",
    "vitest": "^3.1.0"
  }
}
```

- [ ] **Step 2: Criar `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Criar `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `.gitignore`, `.env.example`**

`next.config.ts`:
```ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {}

export default nextConfig
```

`postcss.config.mjs`:
```js
export default { plugins: { '@tailwindcss/postcss': {} } }
```

`vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config'
import path from 'node:path'

export default defineConfig({
  test: { include: ['src/**/*.test.ts'] },
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
})
```

`.gitignore`:
```
node_modules/
.next/
.env.local
.env*.local
*.tsbuildinfo
next-env.d.ts
```

`.env.example`:
```
NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=chave-anon-do-projeto
```

- [ ] **Step 4: Criar `src/app/globals.css` (tema roxo escuro do app original)**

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
```

- [ ] **Step 5: Criar `src/app/layout.tsx` e `src/app/page.tsx`**

`src/app/layout.tsx`:
```tsx
import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'BaterPonto',
  description: 'Controle de ponto pessoal',
}

export const viewport: Viewport = { themeColor: '#3b2273' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="mx-auto min-h-dvh max-w-[430px] bg-bg shadow-2xl">{children}</div>
      </body>
    </html>
  )
}
```

`src/app/page.tsx`:
```tsx
import { redirect } from 'next/navigation'

export default function Home() {
  redirect('/hoje')
}
```

- [ ] **Step 6: Instalar e validar build**

Run: `rtk npm install`
Expected: instalação sem erros.

Run: `rtk npm run build`
Expected: build OK (a rota `/` redireciona para `/hoje`, que ainda não existe — 404 em runtime é esperado por enquanto; o build deve passar).

- [ ] **Step 7: Commit**

```bash
rtk git add -A && rtk git commit -m "chore: scaffold Next.js 15 + Tailwind v4 + Vitest"
```

---

### Task 2: Migration do Supabase + clients

**Files:**
- Create: `supabase/migrations/0001_initial.sql`, `src/lib/types.ts`, `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/middleware.ts`, `src/middleware.ts`

- [ ] **Step 1: Criar `supabase/migrations/0001_initial.sql`**

```sql
create type balance_target as enum ('banco', 'hora_extra');
create type punch_direction as enum ('entrada', 'saida');

create table public.settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  daily_goal_minutes int not null default 480 check (daily_goal_minutes between 0 and 1440),
  work_days int[] not null default '{1,2,3,4,5}',
  entry_limit_time time,
  warn_before_minutes int not null default 30 check (warn_before_minutes between 0 and 720),
  default_balance_target balance_target not null default 'banco',
  updated_at timestamptz not null default now()
);

create table public.punches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  punched_at timestamptz not null,
  direction punch_direction not null,
  note text,
  manual boolean not null default false,
  created_at timestamptz not null default now()
);
create index punches_user_time on public.punches (user_id, punched_at);

create table public.day_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  balance_target balance_target not null default 'banco',
  tags text[] not null default '{}',
  description text,
  unique (user_id, date)
);

alter table public.settings enable row level security;
alter table public.punches enable row level security;
alter table public.day_records enable row level security;

create policy "own settings" on public.settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own punches" on public.punches
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own day_records" on public.day_records
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
```

- [ ] **Step 2: Criar `src/lib/types.ts` (tipos das linhas do banco)**

```ts
export type BalanceTarget = 'banco' | 'hora_extra'
export type Direction = 'entrada' | 'saida'

export interface Settings {
  user_id: string
  daily_goal_minutes: number
  work_days: number[] // 0=dom ... 6=sáb
  entry_limit_time: string | null // 'HH:MM:SS'
  warn_before_minutes: number
  default_balance_target: BalanceTarget
}

export interface PunchRow {
  id: string
  user_id: string
  punched_at: string // ISO timestamptz
  direction: Direction
  note: string | null
  manual: boolean
}

export interface DayRecordRow {
  id: string
  user_id: string
  date: string // 'YYYY-MM-DD'
  balance_target: BalanceTarget
  tags: string[]
  description: string | null
}
```

- [ ] **Step 3: Criar clients Supabase**

`src/lib/supabase/client.ts`:
```ts
import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}
```

`src/lib/supabase/server.ts`:
```ts
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function createClient() {
  const cookieStore = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // chamado de Server Component: o middleware renova a sessão
          }
        },
      },
    }
  )
}
```

`src/lib/supabase/middleware.ts`:
```ts
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const path = request.nextUrl.pathname
  const isLogin = path.startsWith('/login')
  if (!user && !isLogin) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }
  if (user && isLogin) {
    const url = request.nextUrl.clone()
    url.pathname = '/hoje'
    return NextResponse.redirect(url)
  }
  return response
}
```

`src/middleware.ts`:
```ts
import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|sw.js|manifest.webmanifest).*)'],
}
```

- [ ] **Step 4: PAUSA — ação do usuário (Supabase)**

Peça ao usuário para:
1. Criar um projeto em https://supabase.com (região `sa-east-1`).
2. Rodar o SQL de `supabase/migrations/0001_initial.sql` no SQL Editor do dashboard.
3. Copiar `.env.example` para `.env.local` e preencher URL e anon key (Settings → API).
4. Em Authentication → Providers, manter Email habilitado. Para o MVP, desativar "Confirm email" (facilita o primeiro cadastro).

Não prossiga para a Task 9 (login) sem o `.env.local` preenchido. As Tasks 3–8 (lib de cálculo) não dependem do Supabase e podem seguir em paralelo.

- [ ] **Step 5: Validar build e commit**

Run: `rtk npm run build`
Expected: build OK.

```bash
rtk git add -A && rtk git commit -m "feat: schema Supabase (RLS) e clients ssr"
```

---

### Task 3: lib/calculo — tipos e pareamento de batidas (TDD)

**Files:**
- Create: `src/lib/calculo/types.ts`, `src/lib/calculo/pairs.ts`
- Test: `src/lib/calculo/pairs.test.ts`

- [ ] **Step 1: Criar `src/lib/calculo/types.ts`**

```ts
export type Direction = 'entrada' | 'saida'

/** Batida normalizada para o dia local: minutos desde a meia-noite. */
export interface CalcPunch {
  id: string
  minutes: number
  direction: Direction
}

export interface Pair {
  start: CalcPunch
  end: CalcPunch | null
}

export interface PairingResult {
  pairs: Pair[]
  /** true quando a sequência não alterna entrada→saída corretamente */
  broken: boolean
}
```

- [ ] **Step 2: Escrever teste que falha — `src/lib/calculo/pairs.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { pairPunches } from './pairs'
import type { CalcPunch } from './types'

const p = (id: string, minutes: number, direction: 'entrada' | 'saida'): CalcPunch => ({
  id,
  minutes,
  direction,
})

describe('pairPunches', () => {
  it('pareia entrada→saída em ordem', () => {
    const r = pairPunches([p('1', 483, 'entrada'), p('2', 775, 'saida')])
    expect(r.broken).toBe(false)
    expect(r.pairs).toHaveLength(1)
    expect(r.pairs[0]).toMatchObject({ start: { minutes: 483 }, end: { minutes: 775 } })
  })

  it('ordena por horário antes de parear', () => {
    const r = pairPunches([p('2', 775, 'saida'), p('1', 483, 'entrada')])
    expect(r.broken).toBe(false)
    expect(r.pairs[0].start.minutes).toBe(483)
  })

  it('entrada sem saída vira par aberto (end null), sem quebrar', () => {
    const r = pairPunches([p('1', 483, 'entrada')])
    expect(r.broken).toBe(false)
    expect(r.pairs[0].end).toBeNull()
  })

  it('duas entradas seguidas quebram a sequência', () => {
    const r = pairPunches([p('1', 480, 'entrada'), p('2', 500, 'entrada'), p('3', 600, 'saida')])
    expect(r.broken).toBe(true)
  })

  it('saída sem entrada quebra a sequência', () => {
    const r = pairPunches([p('1', 775, 'saida')])
    expect(r.broken).toBe(true)
    expect(r.pairs).toHaveLength(0)
  })

  it('dois turnos com intervalo', () => {
    const r = pairPunches([
      p('1', 483, 'entrada'),
      p('2', 775, 'saida'),
      p('3', 832, 'entrada'),
      p('4', 1099, 'saida'),
    ])
    expect(r.broken).toBe(false)
    expect(r.pairs).toHaveLength(2)
  })
})
```

- [ ] **Step 3: Rodar e ver falhar**

Run: `rtk vitest run src/lib/calculo/pairs.test.ts`
Expected: FAIL — `pairs.ts` não existe.

- [ ] **Step 4: Implementar `src/lib/calculo/pairs.ts`**

```ts
import type { CalcPunch, Pair, PairingResult } from './types'

export function pairPunches(punches: CalcPunch[]): PairingResult {
  const sorted = [...punches].sort((a, b) => a.minutes - b.minutes)
  const pairs: Pair[] = []
  let broken = false
  let open: CalcPunch | null = null

  for (const punch of sorted) {
    if (punch.direction === 'entrada') {
      if (open) broken = true
      open = punch
    } else {
      if (!open) {
        broken = true
        continue
      }
      pairs.push({ start: open, end: punch })
      open = null
    }
  }
  if (open) pairs.push({ start: open, end: null })
  return { pairs, broken }
}
```

- [ ] **Step 5: Rodar e ver passar; commit**

Run: `rtk vitest run src/lib/calculo/pairs.test.ts`
Expected: 6 passed.

```bash
rtk git add src/lib/calculo && rtk git commit -m "feat: pareamento de batidas entrada/saida"
```

---

### Task 4: lib/calculo — resumo do dia (TDD)

**Files:**
- Create: `src/lib/calculo/day.ts`
- Test: `src/lib/calculo/day.test.ts`

- [ ] **Step 1: Escrever teste que falha — `src/lib/calculo/day.test.ts`**

Cenário base = dia do screenshot: 08:03→12:55 e 13:52→18:19 = 09:19 trabalhado, intervalo 00:57.

```ts
import { describe, expect, it } from 'vitest'
import { summarizeDay } from './day'
import type { CalcPunch } from './types'

const p = (id: string, minutes: number, direction: 'entrada' | 'saida'): CalcPunch => ({
  id,
  minutes,
  direction,
})

const fullDay: CalcPunch[] = [
  p('1', 8 * 60 + 3, 'entrada'),
  p('2', 12 * 60 + 55, 'saida'),
  p('3', 13 * 60 + 52, 'entrada'),
  p('4', 18 * 60 + 19, 'saida'),
]

describe('summarizeDay', () => {
  it('calcula trabalhado, intervalo e saldo em dia de trabalho', () => {
    const s = summarizeDay({ punches: fullDay, isWorkDay: true, goalMinutes: 480, isToday: false })
    expect(s.workedMinutes).toBe(559) // 09:19
    expect(s.intervals).toEqual([{ afterPair: 0, minutes: 57 }])
    expect(s.saldoMinutes).toBe(79) // 559 - 480
    expect(s.inProgress).toBe(false)
    expect(s.inconsistent).toBe(false)
    expect(s.hasRecord).toBe(true)
  })

  it('dia de trabalho sem registro tem saldo zero', () => {
    const s = summarizeDay({ punches: [], isWorkDay: true, goalMinutes: 480, isToday: false })
    expect(s.saldoMinutes).toBe(0)
    expect(s.hasRecord).toBe(false)
  })

  it('dia fora da escala soma tudo como saldo positivo', () => {
    const s = summarizeDay({
      punches: [p('1', 540, 'entrada'), p('2', 660, 'saida')],
      isWorkDay: false,
      goalMinutes: 480,
      isToday: false,
    })
    expect(s.saldoMinutes).toBe(120)
  })

  it('jornada em andamento hoje usa nowMinutes e calcula faltante', () => {
    const s = summarizeDay({
      punches: [p('1', 483, 'entrada')],
      isWorkDay: true,
      goalMinutes: 480,
      isToday: true,
      nowMinutes: 514, // 08:34 -> 31 min trabalhados
    })
    expect(s.inProgress).toBe(true)
    expect(s.workedMinutes).toBe(31)
    expect(s.remainingMinutes).toBe(449) // faltam 07:29
    expect(s.inconsistent).toBe(false)
  })

  it('entrada sem saída em dia passado é inconsistente e sai do cálculo', () => {
    const s = summarizeDay({
      punches: [p('1', 483, 'entrada')],
      isWorkDay: true,
      goalMinutes: 480,
      isToday: false,
    })
    expect(s.inconsistent).toBe(true)
    expect(s.saldoMinutes).toBe(0)
  })

  it('sequência quebrada é inconsistente mesmo hoje', () => {
    const s = summarizeDay({
      punches: [p('1', 480, 'entrada'), p('2', 500, 'entrada')],
      isWorkDay: true,
      goalMinutes: 480,
      isToday: true,
      nowMinutes: 600,
    })
    expect(s.inconsistent).toBe(true)
  })

  it('progress limita em 1', () => {
    const s = summarizeDay({ punches: fullDay, isWorkDay: true, goalMinutes: 480, isToday: false })
    expect(s.progress).toBe(1)
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `rtk vitest run src/lib/calculo/day.test.ts`
Expected: FAIL — `day.ts` não existe.

- [ ] **Step 3: Implementar `src/lib/calculo/day.ts`**

```ts
import { pairPunches } from './pairs'
import type { CalcPunch } from './types'

export interface DayInput {
  punches: CalcPunch[]
  isWorkDay: boolean
  goalMinutes: number
  isToday: boolean
  nowMinutes?: number
}

export interface Interval {
  afterPair: number
  minutes: number
}

export interface DaySummary {
  workedMinutes: number
  intervals: Interval[]
  saldoMinutes: number
  inProgress: boolean
  inconsistent: boolean
  hasRecord: boolean
  remainingMinutes: number
  progress: number
}

export function summarizeDay(input: DayInput): DaySummary {
  const { pairs, broken } = pairPunches(input.punches)
  const hasRecord = input.punches.length > 0
  const openPair = pairs.find((pair) => pair.end === null)
  const inProgress = !!openPair && input.isToday && !broken
  const inconsistent = broken || (!!openPair && !input.isToday)

  let workedMinutes = 0
  if (!inconsistent) {
    for (const pair of pairs) {
      if (pair.end) workedMinutes += pair.end.minutes - pair.start.minutes
      else if (inProgress && input.nowMinutes !== undefined)
        workedMinutes += Math.max(0, input.nowMinutes - pair.start.minutes)
    }
  }

  const intervals: Interval[] = []
  for (let i = 1; i < pairs.length; i++) {
    const prevEnd = pairs[i - 1].end
    if (prevEnd) intervals.push({ afterPair: i - 1, minutes: pairs[i].start.minutes - prevEnd.minutes })
  }

  const saldoMinutes = inconsistent || !hasRecord
    ? 0
    : input.isWorkDay
      ? workedMinutes - input.goalMinutes
      : workedMinutes

  const remainingMinutes = Math.max(0, input.goalMinutes - workedMinutes)
  const progress = input.goalMinutes === 0 ? 1 : Math.min(1, workedMinutes / input.goalMinutes)

  return { workedMinutes, intervals, saldoMinutes, inProgress, inconsistent, hasRecord, remainingMinutes, progress }
}
```

- [ ] **Step 4: Rodar e ver passar; commit**

Run: `rtk vitest run src/lib/calculo/day.test.ts`
Expected: 7 passed.

```bash
rtk git add src/lib/calculo && rtk git commit -m "feat: resumo do dia (trabalhado, intervalo, saldo, inconsistencia)"
```

---

### Task 5: lib/calculo — mês e acumulados (TDD)

**Files:**
- Create: `src/lib/calculo/month.ts`
- Test: `src/lib/calculo/month.test.ts`

- [ ] **Step 1: Escrever teste que falha — `src/lib/calculo/month.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { bancoTotal, horaExtraTotal, monthTotals } from './month'
import type { DayTotals } from './month'

const d = (
  date: string,
  saldoMinutes: number,
  target: 'banco' | 'hora_extra' = 'banco',
  extra: Partial<DayTotals> = {}
): DayTotals => ({
  date,
  saldoMinutes,
  workedMinutes: Math.max(0, saldoMinutes + 480),
  balanceTarget: target,
  inconsistent: false,
  ...extra,
})

describe('totais', () => {
  const days: DayTotals[] = [
    d('2026-06-26', 17),
    d('2026-06-29', 26),
    d('2026-06-30', 32),
    d('2026-07-01', 31),
    d('2026-07-02', 45, 'hora_extra'),
    d('2026-07-03', 60, 'banco', { inconsistent: true }),
  ]

  it('monthTotals soma trabalhado e saldo apenas do mês', () => {
    const t = monthTotals(days, '2026-06')
    expect(t.saldoMinutes).toBe(75) // 17+26+32 = 01:15 (screenshot)
    expect(t.workedMinutes).toBe(497 + 506 + 512)
  })

  it('banco acumula todos os meses, só destino banco e dias consistentes', () => {
    expect(bancoTotal(days)).toBe(17 + 26 + 32 + 31)
  })

  it('hora extra acumula separado', () => {
    expect(horaExtraTotal(days)).toBe(45)
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `rtk vitest run src/lib/calculo/month.test.ts`
Expected: FAIL — `month.ts` não existe.

- [ ] **Step 3: Implementar `src/lib/calculo/month.ts`**

```ts
export interface DayTotals {
  date: string // 'YYYY-MM-DD'
  saldoMinutes: number
  workedMinutes: number
  balanceTarget: 'banco' | 'hora_extra'
  inconsistent: boolean
}

const valid = (days: DayTotals[]) => days.filter((day) => !day.inconsistent)

export function monthTotals(days: DayTotals[], month: string) {
  const inMonth = valid(days).filter((day) => day.date.startsWith(month))
  return {
    saldoMinutes: inMonth.reduce((sum, day) => sum + day.saldoMinutes, 0),
    workedMinutes: inMonth.reduce((sum, day) => sum + day.workedMinutes, 0),
  }
}

export function bancoTotal(days: DayTotals[]): number {
  return valid(days)
    .filter((day) => day.balanceTarget === 'banco')
    .reduce((sum, day) => sum + day.saldoMinutes, 0)
}

export function horaExtraTotal(days: DayTotals[]): number {
  return valid(days)
    .filter((day) => day.balanceTarget === 'hora_extra')
    .reduce((sum, day) => sum + Math.max(0, day.saldoMinutes), 0)
}
```

- [ ] **Step 4: Rodar e ver passar; commit**

Run: `rtk vitest run src/lib/calculo/month.test.ts`
Expected: 3 passed.

```bash
rtk git add src/lib/calculo && rtk git commit -m "feat: totais do mes, banco de horas e hora extra"
```

---

### Task 6: lib/calculo — formatação HH:MM (TDD)

**Files:**
- Create: `src/lib/calculo/format.ts`
- Test: `src/lib/calculo/format.test.ts`

- [ ] **Step 1: Escrever teste que falha — `src/lib/calculo/format.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { fmtHM, fmtSigned, parseHM } from './format'

describe('format', () => {
  it('fmtHM formata minutos como HH:MM', () => {
    expect(fmtHM(75)).toBe('01:15')
    expect(fmtHM(559)).toBe('09:19')
    expect(fmtHM(0)).toBe('00:00')
    expect(fmtHM(1440 + 30)).toBe('24:30')
  })

  it('fmtSigned inclui sinal negativo', () => {
    expect(fmtSigned(31)).toBe('00:31')
    expect(fmtSigned(-31)).toBe('-00:31')
    expect(fmtSigned(0)).toBe('00:00')
  })

  it('parseHM converte HH:MM em minutos e rejeita inválidos', () => {
    expect(parseHM('08:03')).toBe(483)
    expect(parseHM('00:00')).toBe(0)
    expect(parseHM('24:00')).toBeNull()
    expect(parseHM('8h30')).toBeNull()
    expect(parseHM('12:60')).toBeNull()
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `rtk vitest run src/lib/calculo/format.test.ts`
Expected: FAIL — `format.ts` não existe.

- [ ] **Step 3: Implementar `src/lib/calculo/format.ts`**

```ts
export function fmtHM(minutes: number): string {
  const abs = Math.abs(minutes)
  const h = Math.floor(abs / 60)
  const m = abs % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function fmtSigned(minutes: number): string {
  return minutes < 0 ? `-${fmtHM(minutes)}` : fmtHM(minutes)
}

export function parseHM(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value)
  if (!match) return null
  const h = Number(match[1])
  const m = Number(match[2])
  if (h > 23 || m > 59) return null
  return h * 60 + m
}
```

- [ ] **Step 4: Rodar e ver passar; commit**

Run: `rtk vitest run src/lib/calculo/format.test.ts`
Expected: 3 passed.

```bash
rtk git add src/lib/calculo && rtk git commit -m "feat: formatacao e parse HH:MM"
```

---

### Task 7: lib/calculo — fuso horário (TDD)

**Files:**
- Create: `src/lib/calculo/tz.ts`
- Test: `src/lib/calculo/tz.test.ts`

- [ ] **Step 1: Escrever teste que falha — `src/lib/calculo/tz.test.ts`**

America/Bahia é UTC−03:00 fixo (sem horário de verão), o que torna os casos determinísticos.

```ts
import { describe, expect, it } from 'vitest'
import { APP_TZ, addDays, localDayUtcRange, localParts, monthOf, todayLocal, utcFromLocal, weekdayOf } from './tz'

describe('tz (America/Bahia, UTC-3)', () => {
  it('localParts converte ISO UTC para data e minutos locais', () => {
    // 11:03 UTC = 08:03 local = 483 minutos
    expect(localParts('2026-07-01T11:03:00.000Z', APP_TZ)).toEqual({ date: '2026-07-01', minutes: 483 })
  })

  it('localParts na virada do dia', () => {
    expect(localParts('2026-07-01T02:30:00.000Z', APP_TZ)).toEqual({ date: '2026-06-30', minutes: 1410 }) // 23:30 do dia anterior
  })

  it('utcFromLocal é o inverso de localParts', () => {
    const iso = utcFromLocal('2026-07-01', 483, APP_TZ) // 08:03 local
    expect(iso).toBe('2026-07-01T11:03:00.000Z')
  })

  it('localDayUtcRange cobre o dia local inteiro', () => {
    expect(localDayUtcRange('2026-07-01', APP_TZ)).toEqual({
      start: '2026-07-01T03:00:00.000Z',
      end: '2026-07-02T03:00:00.000Z',
    })
  })

  it('todayLocal usa o relógio informado', () => {
    expect(todayLocal(APP_TZ, new Date('2026-07-02T01:00:00.000Z'))).toBe('2026-07-01')
  })

  it('weekdayOf retorna 0=dom..6=sáb', () => {
    expect(weekdayOf('2026-07-01')).toBe(3) // quarta
    expect(weekdayOf('2026-07-05')).toBe(0) // domingo
  })

  it('addDays e monthOf', () => {
    expect(addDays('2026-06-30', 1)).toBe('2026-07-01')
    expect(addDays('2026-07-01', -1)).toBe('2026-06-30')
    expect(monthOf('2026-07-01')).toBe('2026-07')
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `rtk vitest run src/lib/calculo/tz.test.ts`
Expected: FAIL — `tz.ts` não existe.

- [ ] **Step 3: Implementar `src/lib/calculo/tz.ts`**

```ts
export const APP_TZ = 'America/Bahia'

const partsFmt = (tz: string) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

/** Converte um instante UTC (ISO) para { date: 'YYYY-MM-DD', minutes desde 00:00 } no fuso dado. */
export function localParts(iso: string, tz: string): { date: string; minutes: number } {
  const parts = partsFmt(tz).formatToParts(new Date(iso))
  const get = (type: string) => parts.find((part) => part.type === type)!.value
  const hour = Number(get('hour')) % 24 // Intl pode retornar '24' à meia-noite
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    minutes: hour * 60 + Number(get('minute')),
  }
}

/** Instante UTC (ISO) correspondente a `date` + `minutes` no fuso dado. */
export function utcFromLocal(date: string, minutes: number, tz: string): string {
  let guess = Date.parse(`${date}T00:00:00Z`) + minutes * 60_000
  for (let i = 0; i < 3; i++) {
    const got = localParts(new Date(guess).toISOString(), tz)
    const gotAbs = Date.parse(`${got.date}T00:00:00Z`) + got.minutes * 60_000
    const wantAbs = Date.parse(`${date}T00:00:00Z`) + minutes * 60_000
    if (gotAbs === wantAbs) break
    guess += wantAbs - gotAbs
  }
  return new Date(guess).toISOString()
}

export function localDayUtcRange(date: string, tz: string): { start: string; end: string } {
  return { start: utcFromLocal(date, 0, tz), end: utcFromLocal(addDays(date, 1), 0, tz) }
}

export function todayLocal(tz: string, now: Date = new Date()): string {
  return localParts(now.toISOString(), tz).date
}

export function nowMinutesLocal(tz: string, now: Date = new Date()): number {
  return localParts(now.toISOString(), tz).minutes
}

export function weekdayOf(date: string): number {
  return new Date(`${date}T12:00:00Z`).getUTCDay()
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function monthOf(date: string): string {
  return date.slice(0, 7)
}
```

- [ ] **Step 4: Rodar e ver passar; commit**

Run: `rtk vitest run src/lib/calculo/tz.test.ts`
Expected: 7 passed.

```bash
rtk git add src/lib/calculo && rtk git commit -m "feat: conversoes de fuso horario (America/Bahia)"
```

---

### Task 8: lib/calculo — status do limite de entrada (TDD)

**Files:**
- Create: `src/lib/calculo/entry-limit.ts`
- Test: `src/lib/calculo/entry-limit.test.ts`

- [ ] **Step 1: Escrever teste que falha — `src/lib/calculo/entry-limit.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { entryLimitStatus } from './entry-limit'

const base = { limitMinutes: 490, warnBeforeMinutes: 30, hasEntry: false, isWorkDay: true } // limite 08:10

describe('entryLimitStatus', () => {
  it('longe do limite: nada', () => {
    expect(entryLimitStatus({ ...base, nowMinutes: 400 })).toEqual({ kind: 'none' })
  })

  it('dentro da janela de aviso: warning com minutos restantes', () => {
    expect(entryLimitStatus({ ...base, nowMinutes: 467 })).toEqual({ kind: 'warning', minutesLeft: 23 })
  })

  it('exatamente no limite ainda é warning com 0', () => {
    expect(entryLimitStatus({ ...base, nowMinutes: 490 })).toEqual({ kind: 'warning', minutesLeft: 0 })
  })

  it('após o limite: late com atraso', () => {
    expect(entryLimitStatus({ ...base, nowMinutes: 502 })).toEqual({ kind: 'late', minutesLate: 12 })
  })

  it('já bateu entrada: nada', () => {
    expect(entryLimitStatus({ ...base, nowMinutes: 502, hasEntry: true })).toEqual({ kind: 'none' })
  })

  it('fora da escala ou sem limite configurado: nada', () => {
    expect(entryLimitStatus({ ...base, nowMinutes: 502, isWorkDay: false })).toEqual({ kind: 'none' })
    expect(entryLimitStatus({ ...base, nowMinutes: 502, limitMinutes: null })).toEqual({ kind: 'none' })
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `rtk vitest run src/lib/calculo/entry-limit.test.ts`
Expected: FAIL — `entry-limit.ts` não existe.

- [ ] **Step 3: Implementar `src/lib/calculo/entry-limit.ts`**

```ts
export type EntryLimitStatus =
  | { kind: 'none' }
  | { kind: 'warning'; minutesLeft: number }
  | { kind: 'late'; minutesLate: number }

export function entryLimitStatus(opts: {
  nowMinutes: number
  limitMinutes: number | null
  warnBeforeMinutes: number
  hasEntry: boolean
  isWorkDay: boolean
}): EntryLimitStatus {
  const { nowMinutes, limitMinutes, warnBeforeMinutes, hasEntry, isWorkDay } = opts
  if (limitMinutes === null || hasEntry || !isWorkDay) return { kind: 'none' }
  if (nowMinutes > limitMinutes) return { kind: 'late', minutesLate: nowMinutes - limitMinutes }
  if (nowMinutes >= limitMinutes - warnBeforeMinutes)
    return { kind: 'warning', minutesLeft: limitMinutes - nowMinutes }
  return { kind: 'none' }
}
```

- [ ] **Step 4: Rodar tudo e commit**

Run: `rtk vitest run`
Expected: todos os testes das Tasks 3–8 passando.

```bash
rtk git add src/lib/calculo && rtk git commit -m "feat: status do limite de atraso na entrada"
```

---

### Task 9: Login (page + actions)

**Files:**
- Create: `src/lib/actions/auth.ts`, `src/app/login/page.tsx`

**Pré-requisito:** `.env.local` preenchido (Task 2, Step 4).

- [ ] **Step 1: Criar `src/lib/actions/auth.ts`**

```ts
'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const credentials = z.object({
  email: z.string().email(),
  password: z.string().min(6),
})

function fail(message: string): never {
  redirect(`/login?erro=${encodeURIComponent(message)}`)
}

export async function signIn(formData: FormData) {
  const parsed = credentials.safeParse(Object.fromEntries(formData))
  if (!parsed.success) fail('E-mail ou senha inválidos')
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)
  if (error) fail('Não foi possível entrar: ' + error.message)
  redirect('/hoje')
}

export async function signUp(formData: FormData) {
  const parsed = credentials.safeParse(Object.fromEntries(formData))
  if (!parsed.success) fail('E-mail inválido ou senha menor que 6 caracteres')
  const supabase = await createClient()
  const { error } = await supabase.auth.signUp(parsed.data)
  if (error) fail('Não foi possível cadastrar: ' + error.message)
  redirect('/hoje')
}

export async function resetPassword(formData: FormData) {
  const email = z.string().email().safeParse(formData.get('email'))
  if (!email.success) fail('Informe um e-mail válido para recuperar a senha')
  const supabase = await createClient()
  await supabase.auth.resetPasswordForEmail(email.data)
  redirect('/login?erro=' + encodeURIComponent('Enviamos um link de recuperação para o seu e-mail'))
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
```

- [ ] **Step 2: Criar `src/app/login/page.tsx`**

```tsx
import { resetPassword, signIn, signUp } from '@/lib/actions/auth'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>
}) {
  const { erro } = await searchParams
  return (
    <main className="flex min-h-dvh flex-col justify-center gap-6 px-8">
      <h1 className="text-center text-3xl font-bold">BaterPonto</h1>
      {erro && (
        <p className="rounded-lg bg-negative/20 px-4 py-3 text-sm text-negative">{erro}</p>
      )}
      <form className="flex flex-col gap-3">
        <input
          name="email"
          type="email"
          required
          placeholder="E-mail"
          className="rounded-xl bg-surface px-4 py-3 outline-none placeholder:text-muted"
        />
        <input
          name="password"
          type="password"
          required
          placeholder="Senha"
          className="rounded-xl bg-surface px-4 py-3 outline-none placeholder:text-muted"
        />
        <button formAction={signIn} className="rounded-xl bg-gold py-3 font-bold text-black">
          Entrar
        </button>
        <button formAction={signUp} className="rounded-xl bg-surface-2 py-3 font-semibold">
          Cadastrar
        </button>
        <button formAction={resetPassword} className="py-2 text-sm text-muted underline">
          Esqueci a senha
        </button>
      </form>
    </main>
  )
}
```

- [ ] **Step 3: Verificar manualmente**

Run: `rtk npm run dev` (em background) e abrir http://localhost:3000
Expected: redireciona para `/login`; cadastro cria usuário e redireciona para `/hoje` (404 por enquanto — a rota vem na Task 12); login com senha errada mostra o erro.

- [ ] **Step 4: Commit**

```bash
rtk git add -A && rtk git commit -m "feat: autenticacao com Supabase (entrar, cadastrar, recuperar)"
```

---

### Task 10: Shell do app — guard, nav inferior e cabeçalho de métricas

**Files:**
- Create: `src/app/(app)/layout.tsx`, `src/components/bottom-nav.tsx`, `src/components/metrics-header.tsx`

- [ ] **Step 1: Criar `src/components/bottom-nav.tsx` (client, marca a aba ativa)**

```tsx
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const tabs = [
  { href: '/calendario', label: 'Calendário', icon: '📅' },
  { href: '/hoje', label: 'Hoje', icon: '🗓️' },
  { href: '/mais', label: 'Mais', icon: '•••' },
]

export function BottomNav() {
  const pathname = usePathname()
  return (
    <nav className="fixed bottom-0 left-1/2 z-20 w-full max-w-[430px] -translate-x-1/2 border-t border-surface-2 bg-bg">
      <div className="flex">
        {tabs.map((tab) => {
          const active = pathname.startsWith(tab.href)
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className="flex flex-1 flex-col items-center gap-1 py-3 text-sm"
            >
              <span
                className={`rounded-full px-5 py-1 ${active ? 'bg-accent' : ''}`}
                aria-hidden
              >
                {tab.icon}
              </span>
              <span className={active ? 'font-semibold' : 'text-muted'}>{tab.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
```

- [ ] **Step 2: Criar `src/components/metrics-header.tsx` (server, cabeçalho roxo com 3 métricas)**

```tsx
import { fmtSigned, fmtHM } from '@/lib/calculo/format'

export function MetricsHeader({
  title,
  prevHref,
  nextHref,
  totalMinutes,
  saldoLabel,
  saldoMinutes,
  bancoMinutes,
}: {
  title: string
  prevHref: string
  nextHref: string
  totalMinutes: number
  saldoLabel: string
  saldoMinutes: number
  bancoMinutes: number
}) {
  const saldoColor = saldoMinutes < 0 ? 'text-negative' : 'text-positive'
  const bancoColor = bancoMinutes < 0 ? 'text-negative' : 'text-positive'
  return (
    <header className="rounded-b-3xl bg-header px-4 pb-6 pt-4">
      <div className="flex items-center justify-between">
        <a href={prevHref} className="px-3 py-1 text-2xl" aria-label="Anterior">‹</a>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <a href={nextHref} className="px-3 py-1 text-2xl" aria-label="Próximo">›</a>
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

- [ ] **Step 3: Criar `src/app/(app)/layout.tsx` (guard de auth + nav)**

```tsx
import { redirect } from 'next/navigation'
import { BottomNav } from '@/components/bottom-nav'
import { createClient } from '@/lib/supabase/server'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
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

- [ ] **Step 4: Build e commit**

Run: `rtk npm run build`
Expected: build OK.

```bash
rtk git add -A && rtk git commit -m "feat: shell do app com guard de auth e navegacao inferior"
```

---

### Task 11: Camada de dados + Server Actions

**Files:**
- Create: `src/lib/data.ts`, `src/lib/actions/punches.ts`, `src/lib/actions/day-records.ts`, `src/lib/actions/settings.ts`

- [ ] **Step 1: Criar `src/lib/data.ts` (queries + montagem dos dias computados)**

```ts
import { summarizeDay, type DaySummary } from '@/lib/calculo/day'
import type { DayTotals } from '@/lib/calculo/month'
import { APP_TZ, localParts, nowMinutesLocal, todayLocal, weekdayOf } from '@/lib/calculo/tz'
import { createClient } from '@/lib/supabase/server'
import type { BalanceTarget, DayRecordRow, Direction, PunchRow, Settings } from '@/lib/types'

export interface PunchView {
  id: string
  minutes: number
  direction: Direction
  note: string | null
  manual: boolean
}

export interface DayComputed {
  date: string
  isWorkDay: boolean
  punches: PunchView[]
  summary: DaySummary
  balanceTarget: BalanceTarget
  tags: string[]
  description: string | null
}

export async function getUserId(): Promise<string> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('não autenticado')
  return user.id
}

/** Lê as configurações; cria a linha padrão no primeiro acesso. */
export async function loadSettings(): Promise<Settings> {
  const supabase = await createClient()
  const userId = await getUserId()
  const { data, error } = await supabase.from('settings').select('*').eq('user_id', userId).maybeSingle()
  if (error) throw error
  if (data) return data as Settings
  const { data: created, error: insertError } = await supabase
    .from('settings')
    .insert({ user_id: userId })
    .select('*')
    .single()
  if (insertError) throw insertError
  return created as Settings
}

/** Carrega TODAS as batidas e day_records do usuário e monta os dias computados. */
export async function loadAllDays(settings: Settings): Promise<Map<string, DayComputed>> {
  const supabase = await createClient()
  const [punchesRes, recordsRes] = await Promise.all([
    supabase.from('punches').select('*').order('punched_at'),
    supabase.from('day_records').select('*'),
  ])
  if (punchesRes.error) throw punchesRes.error
  if (recordsRes.error) throw recordsRes.error

  const recordByDate = new Map<string, DayRecordRow>(
    (recordsRes.data as DayRecordRow[]).map((row) => [row.date, row])
  )
  const punchesByDate = new Map<string, PunchView[]>()
  for (const row of punchesRes.data as PunchRow[]) {
    const { date, minutes } = localParts(row.punched_at, APP_TZ)
    const list = punchesByDate.get(date) ?? []
    list.push({ id: row.id, minutes, direction: row.direction, note: row.note, manual: row.manual })
    punchesByDate.set(date, list)
  }

  const today = todayLocal(APP_TZ)
  const nowMin = nowMinutesLocal(APP_TZ)
  const allDates = new Set([...punchesByDate.keys(), ...recordByDate.keys()])
  const days = new Map<string, DayComputed>()
  for (const date of allDates) {
    days.set(date, buildDay(date, punchesByDate.get(date) ?? [], recordByDate.get(date), settings, today, nowMin))
  }
  return days
}

export function buildDay(
  date: string,
  punches: PunchView[],
  record: DayRecordRow | undefined,
  settings: Settings,
  today: string,
  nowMin: number
): DayComputed {
  const isWorkDay = settings.work_days.includes(weekdayOf(date))
  const summary = summarizeDay({
    punches,
    isWorkDay,
    goalMinutes: settings.daily_goal_minutes,
    isToday: date === today,
    nowMinutes: nowMin,
  })
  return {
    date,
    isWorkDay,
    punches: [...punches].sort((a, b) => a.minutes - b.minutes),
    summary,
    balanceTarget: record?.balance_target ?? settings.default_balance_target,
    tags: record?.tags ?? [],
    description: record?.description ?? null,
  }
}

export function toDayTotals(days: Map<string, DayComputed>): DayTotals[] {
  return [...days.values()].map((day) => ({
    date: day.date,
    saldoMinutes: day.summary.saldoMinutes,
    workedMinutes: day.summary.workedMinutes,
    balanceTarget: day.balanceTarget,
    inconsistent: day.summary.inconsistent,
  }))
}
```

- [ ] **Step 2: Criar `src/lib/actions/punches.ts`**

```ts
'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { parseHM } from '@/lib/calculo/format'
import { APP_TZ, localDayUtcRange, utcFromLocal } from '@/lib/calculo/tz'
import { createClient } from '@/lib/supabase/server'

export interface ActionResult {
  ok: boolean
  error?: string
}

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'data inválida')
const timeSchema = z.string().regex(/^\d{2}:\d{2}$/, 'hora inválida')

function revalidate() {
  revalidatePath('/hoje')
  revalidatePath('/calendario')
  revalidatePath('/detalhado')
  revalidatePath('/mais')
}

/** Bate agora: direção alternada (nº de batidas do dia par → entrada; ímpar → saída). */
export async function punchNow(date: string): Promise<ActionResult> {
  const parsedDate = dateSchema.safeParse(date)
  if (!parsedDate.success) return { ok: false, error: parsedDate.error.issues[0].message }
  const supabase = await createClient()
  const range = localDayUtcRange(parsedDate.data, APP_TZ)
  const { count, error: countError } = await supabase
    .from('punches')
    .select('*', { count: 'exact', head: true })
    .gte('punched_at', range.start)
    .lt('punched_at', range.end)
  if (countError) return { ok: false, error: countError.message }
  const direction = (count ?? 0) % 2 === 0 ? 'entrada' : 'saida'
  const { data: userRes } = await supabase.auth.getUser()
  const { error } = await supabase.from('punches').insert({
    user_id: userRes.user!.id,
    punched_at: new Date().toISOString(),
    direction,
    manual: false,
  })
  if (error) return { ok: false, error: error.message }
  revalidate()
  return { ok: true }
}

const manualPunchSchema = z.object({
  date: dateSchema,
  time: timeSchema,
  direction: z.enum(['entrada', 'saida']),
  note: z.string().max(200).optional(),
})

export async function addPunch(input: z.infer<typeof manualPunchSchema>): Promise<ActionResult> {
  const parsed = manualPunchSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  const minutes = parseHM(parsed.data.time)
  if (minutes === null) return { ok: false, error: 'hora inválida' }
  const supabase = await createClient()
  const { data: userRes } = await supabase.auth.getUser()
  const { error } = await supabase.from('punches').insert({
    user_id: userRes.user!.id,
    punched_at: utcFromLocal(parsed.data.date, minutes, APP_TZ),
    direction: parsed.data.direction,
    note: parsed.data.note || null,
    manual: true,
  })
  if (error) return { ok: false, error: error.message }
  revalidate()
  return { ok: true }
}

const updatePunchSchema = z.object({
  id: z.string().uuid(),
  date: dateSchema,
  time: timeSchema,
  direction: z.enum(['entrada', 'saida']),
  note: z.string().max(200).optional(),
})

export async function updatePunch(input: z.infer<typeof updatePunchSchema>): Promise<ActionResult> {
  const parsed = updatePunchSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  const minutes = parseHM(parsed.data.time)
  if (minutes === null) return { ok: false, error: 'hora inválida' }
  const supabase = await createClient()
  const { error } = await supabase
    .from('punches')
    .update({
      punched_at: utcFromLocal(parsed.data.date, minutes, APP_TZ),
      direction: parsed.data.direction,
      note: parsed.data.note || null,
      manual: true,
    })
    .eq('id', parsed.data.id)
  if (error) return { ok: false, error: error.message }
  revalidate()
  return { ok: true }
}

export async function deletePunch(id: string): Promise<ActionResult> {
  const parsed = z.string().uuid().safeParse(id)
  if (!parsed.success) return { ok: false, error: 'id inválido' }
  const supabase = await createClient()
  const { error } = await supabase.from('punches').delete().eq('id', parsed.data)
  if (error) return { ok: false, error: error.message }
  revalidate()
  return { ok: true }
}
```

- [ ] **Step 3: Criar `src/lib/actions/day-records.ts`**

```ts
'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import type { ActionResult } from '@/lib/actions/punches'

const schema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  balanceTarget: z.enum(['banco', 'hora_extra']).optional(),
  tags: z.array(z.string().min(1).max(30)).max(10).optional(),
  description: z.string().max(500).nullable().optional(),
})

export async function upsertDayRecord(input: z.infer<typeof schema>): Promise<ActionResult> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  const supabase = await createClient()
  const { data: userRes } = await supabase.auth.getUser()
  const patch: Record<string, unknown> = {}
  if (parsed.data.balanceTarget !== undefined) patch.balance_target = parsed.data.balanceTarget
  if (parsed.data.tags !== undefined) patch.tags = parsed.data.tags
  if (parsed.data.description !== undefined) patch.description = parsed.data.description
  const { error } = await supabase
    .from('day_records')
    .upsert(
      { user_id: userRes.user!.id, date: parsed.data.date, ...patch },
      { onConflict: 'user_id,date' }
    )
  if (error) return { ok: false, error: error.message }
  revalidatePath('/hoje')
  revalidatePath('/calendario')
  revalidatePath('/detalhado')
  return { ok: true }
}
```

- [ ] **Step 4: Criar `src/lib/actions/settings.ts`**

```ts
'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import type { ActionResult } from '@/lib/actions/punches'

const schema = z.object({
  daily_goal_minutes: z.number().int().min(0).max(1440),
  work_days: z.array(z.number().int().min(0).max(6)).max(7),
  entry_limit_time: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .nullable(),
  warn_before_minutes: z.number().int().min(0).max(720),
  default_balance_target: z.enum(['banco', 'hora_extra']),
})

export async function updateSettings(input: z.infer<typeof schema>): Promise<ActionResult> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message }
  const supabase = await createClient()
  const { data: userRes } = await supabase.auth.getUser()
  const { error } = await supabase.from('settings').upsert({
    user_id: userRes.user!.id,
    ...parsed.data,
    entry_limit_time: parsed.data.entry_limit_time ? parsed.data.entry_limit_time + ':00' : null,
    updated_at: new Date().toISOString(),
  })
  if (error) return { ok: false, error: error.message }
  revalidatePath('/hoje')
  revalidatePath('/mais')
  return { ok: true }
}
```

- [ ] **Step 5: Build e commit**

Run: `rtk npm run build`
Expected: build OK (nada consome as actions ainda).

```bash
rtk git add -A && rtk git commit -m "feat: camada de dados e server actions (batidas, dia, configuracoes)"
```

---

### Task 12: Tela /hoje

**Files:**
- Create: `src/app/(app)/hoje/page.tsx`, `src/components/day-live.tsx`, `src/components/punch-list.tsx`, `src/components/punch-fab.tsx`, `src/components/balance-target.tsx`, `src/components/day-meta.tsx`

- [ ] **Step 1: Criar `src/components/day-live.tsx` (client: barra de progresso + banner de limite, atualiza a cada 30 s)**

```tsx
'use client'

import { useEffect, useState } from 'react'
import { summarizeDay } from '@/lib/calculo/day'
import { entryLimitStatus } from '@/lib/calculo/entry-limit'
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
      <div className="rounded-xl bg-surface px-4 py-3">
        <div className="flex items-center justify-between text-sm font-semibold">
          <span>Faltam: {fmtHM(summary.remainingMinutes)}</span>
          <span>{pct.toFixed(2)}%</span>
          <span>Meta: {fmtHM(goalMinutes)}</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full bg-positive" style={{ width: `${pct}%` }} />
        </div>
        {summary.inProgress && <p className="mt-2 text-center text-sm text-muted">Em andamento</p>}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Criar `src/components/punch-list.tsx` (client: lista, editar, excluir)**

```tsx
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
```

- [ ] **Step 3: Criar `src/components/punch-fab.tsx` (client: botão + com "bater agora" e manual)**

```tsx
'use client'

import { useState, useTransition } from 'react'
import { addPunch, punchNow } from '@/lib/actions/punches'

export function PunchFab({ date, isToday }: { date: string; isToday: boolean }) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Adicionar batida"
        className="fixed bottom-24 right-1/2 z-20 h-16 w-16 translate-x-[195px] rounded-2xl bg-gold text-4xl font-bold text-black shadow-lg max-[430px]:right-4 max-[430px]:translate-x-0"
      >
        +
      </button>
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
```

- [ ] **Step 4: Criar `src/components/balance-target.tsx` (client: destino do saldo do dia)**

```tsx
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
```

- [ ] **Step 5: Criar `src/components/day-meta.tsx` (client: tags e descrição do dia)**

```tsx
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
```

- [ ] **Step 6: Criar `src/app/(app)/hoje/page.tsx`**

```tsx
import { MetricsHeader } from '@/components/metrics-header'
import { BalanceTargetSelector } from '@/components/balance-target'
import { DayLive } from '@/components/day-live'
import { DayMeta } from '@/components/day-meta'
import { PunchFab } from '@/components/punch-fab'
import { PunchList } from '@/components/punch-list'
import { bancoTotal } from '@/lib/calculo/month'
import { APP_TZ, addDays, todayLocal, weekdayOf } from '@/lib/calculo/tz'
import { buildDay, loadAllDays, loadSettings, toDayTotals } from '@/lib/data'
import { parseHM } from '@/lib/calculo/format'

const WEEKDAYS = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.']

function titleOf(date: string, today: string): string {
  if (date === today) return 'Hoje'
  const [y, m, d] = date.split('-')
  return `${WEEKDAYS[weekdayOf(date)]}, ${d}/${m}/${y.slice(2)}`
}

export default async function HojePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  const params = await searchParams
  const today = todayLocal(APP_TZ)
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? '') ? params.date! : today

  const settings = await loadSettings()
  const days = await loadAllDays(settings)
  const day = days.get(date) ?? buildDay(date, [], undefined, settings, today, 0)
  const banco = bancoTotal(toDayTotals(days))
  const limitMinutes = settings.entry_limit_time ? parseHM(settings.entry_limit_time.slice(0, 5)) : null

  return (
    <main>
      <MetricsHeader
        title={titleOf(date, today)}
        prevHref={`/hoje?date=${addDays(date, -1)}`}
        nextHref={`/hoje?date=${addDays(date, 1)}`}
        totalMinutes={day.summary.workedMinutes}
        saldoLabel="Saldo do dia"
        saldoMinutes={day.summary.saldoMinutes}
        bancoMinutes={banco}
      />
      <div className="flex flex-col gap-4 p-4">
        <DayLive
          date={date}
          punches={day.punches}
          isWorkDay={day.isWorkDay}
          goalMinutes={settings.daily_goal_minutes}
          limitMinutes={limitMinutes}
          warnBeforeMinutes={settings.warn_before_minutes}
        />
        <PunchList date={date} punches={day.punches} />
        <BalanceTargetSelector date={date} current={day.balanceTarget} />
        <DayMeta date={date} tags={day.tags} description={day.description} />
      </div>
      <PunchFab date={date} isToday={date === today} />
    </main>
  )
}
```

- [ ] **Step 7: Verificar manualmente**

Run: `rtk npm run dev` e abrir http://localhost:3000/hoje
Expected: cabeçalho com métricas; "Bater agora" cria entrada; segunda batida vira saída; batida manual, edição e exclusão funcionam; intervalo aparece entre saída→entrada; seletor banco/hora extra alterna; tags/descrição salvam; ‹ › navegam entre dias.

- [ ] **Step 8: Build e commit**

Run: `rtk npm run build`
Expected: build OK.

```bash
rtk git add -A && rtk git commit -m "feat: tela hoje com batidas, progresso ao vivo e limite de entrada"
```

---

### Task 13: Tela /calendario

**Files:**
- Create: `src/lib/calculo/calendar.ts`, `src/lib/calculo/calendar.test.ts`, `src/app/(app)/calendario/page.tsx`

- [ ] **Step 1: Escrever teste que falha — `src/lib/calculo/calendar.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import { monthGrid, monthLabel, shiftMonth, weekDates } from './calendar'

describe('calendar', () => {
  it('monthGrid de junho/2026 começa em domingo com célula vazia até dia 1 (seg)', () => {
    const grid = monthGrid('2026-06')
    expect(grid[0][0]).toBeNull() // dom 31/mai
    expect(grid[0][1]).toBe('2026-06-01')
    expect(grid.at(-1)![2]).toBe('2026-06-30')
    expect(grid.every((week) => week.length === 7)).toBe(true)
  })

  it('shiftMonth navega entre meses e vira o ano', () => {
    expect(shiftMonth('2026-06', 1)).toBe('2026-07')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
  })

  it('monthLabel em português', () => {
    expect(monthLabel('2026-06')).toBe('junho 2026')
  })

  it('weekDates retorna dom→sáb da semana que contém a data', () => {
    expect(weekDates('2026-07-01')).toEqual([
      '2026-06-28', '2026-06-29', '2026-06-30', '2026-07-01', '2026-07-02', '2026-07-03', '2026-07-04',
    ])
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `rtk vitest run src/lib/calculo/calendar.test.ts`
Expected: FAIL — `calendar.ts` não existe.

- [ ] **Step 3: Implementar `src/lib/calculo/calendar.ts`**

```ts
import { addDays, weekdayOf } from './tz'

const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

/** Semanas (dom→sáb) do mês 'YYYY-MM'; células fora do mês são null. */
export function monthGrid(month: string): (string | null)[][] {
  const [year, monthNum] = month.split('-').map(Number)
  const daysInMonth = new Date(Date.UTC(year, monthNum, 0)).getUTCDate()
  const firstWeekday = new Date(Date.UTC(year, monthNum - 1, 1)).getUTCDay()
  const cells: (string | null)[] = Array(firstWeekday).fill(null)
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(`${month}-${String(day).padStart(2, '0')}`)
  }
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (string | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

export function shiftMonth(month: string, delta: number): string {
  const [year, monthNum] = month.split('-').map(Number)
  const d = new Date(Date.UTC(year, monthNum - 1 + delta, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

export function monthLabel(month: string): string {
  const [year, monthNum] = month.split('-').map(Number)
  return `${MONTHS[monthNum - 1]} ${year}`
}

/** Os 7 dias (dom→sáb) da semana que contém `date`. */
export function weekDates(date: string): string[] {
  const start = addDays(date, -weekdayOf(date))
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}
```

- [ ] **Step 4: Rodar e ver passar**

Run: `rtk vitest run src/lib/calculo/calendar.test.ts`
Expected: 4 passed.

- [ ] **Step 5: Criar `src/app/(app)/calendario/page.tsx`**

```tsx
import Link from 'next/link'
import { MetricsHeader } from '@/components/metrics-header'
import { monthGrid, monthLabel, shiftMonth, weekDates } from '@/lib/calculo/calendar'
import { fmtHM, fmtSigned } from '@/lib/calculo/format'
import { bancoTotal, monthTotals } from '@/lib/calculo/month'
import { APP_TZ, addDays, monthOf, todayLocal, weekdayOf } from '@/lib/calculo/tz'
import { loadAllDays, loadSettings, toDayTotals } from '@/lib/data'

const WEEKDAYS = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.']

export default async function CalendarioPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; visao?: string; ref?: string }>
}) {
  const params = await searchParams
  const today = todayLocal(APP_TZ)
  const semana = params.visao === 'semana'
  const ref = /^\d{4}-\d{2}-\d{2}$/.test(params.ref ?? '') ? params.ref! : today
  const month = /^\d{4}-\d{2}$/.test(params.mes ?? '') ? params.mes! : monthOf(semana ? ref : today)

  const settings = await loadSettings()
  const days = await loadAllDays(settings)
  const totals = toDayTotals(days)
  const monthSum = monthTotals(totals, month)
  const banco = bancoTotal(totals)
  const grid = monthGrid(month)

  const prevHref = semana
    ? `/calendario?visao=semana&ref=${addDays(ref, -7)}`
    : `/calendario?mes=${shiftMonth(month, -1)}`
  const nextHref = semana
    ? `/calendario?visao=semana&ref=${addDays(ref, 7)}`
    : `/calendario?mes=${shiftMonth(month, 1)}`

  return (
    <main>
      <MetricsHeader
        title={monthLabel(month)}
        prevHref={prevHref}
        nextHref={nextHref}
        totalMinutes={monthSum.workedMinutes}
        saldoLabel="Saldo do mês"
        saldoMinutes={monthSum.saldoMinutes}
        bancoMinutes={banco}
      />
      <div className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <Link href={`/detalhado?mes=${month}`} className="text-sm text-gold underline">
            ☰ Ver detalhado
          </Link>
          <div className="flex gap-2">
            <Link
              href={`/calendario?mes=${month}`}
              className={`rounded-xl border px-4 py-1 text-sm font-semibold ${
                !semana ? 'border-gold bg-accent text-gold' : 'border-surface-2'
              }`}
            >
              {!semana ? '✓ ' : ''}Mês
            </Link>
            <Link
              href={`/calendario?visao=semana&ref=${ref}`}
              className={`rounded-xl border px-4 py-1 text-sm font-semibold ${
                semana ? 'border-gold bg-accent text-gold' : 'border-surface-2'
              }`}
            >
              {semana ? '✓ ' : ''}Semana
            </Link>
          </div>
        </div>
        {semana ? (
          <div className="flex flex-col gap-2">
            {weekDates(ref).map((date) => {
              const day = days.get(date)
              const saldo = day && day.summary.hasRecord ? day.summary.saldoMinutes : null
              return (
                <Link
                  key={date}
                  href={`/hoje?date=${date}`}
                  className="flex items-center justify-between rounded-xl bg-surface px-4 py-3"
                >
                  <span className={`font-semibold ${date === today ? 'text-gold' : ''}`}>
                    {WEEKDAYS[weekdayOf(date)]} {date.slice(8)}/{date.slice(5, 7)}
                  </span>
                  {day?.summary.inconsistent ? (
                    <span className="text-sm text-negative">inconsistente</span>
                  ) : saldo !== null ? (
                    <span className="text-sm">
                      {fmtHM(day!.summary.workedMinutes)}{' '}
                      <span className={saldo < 0 ? 'text-negative' : 'text-positive'}>
                        {fmtSigned(saldo)}
                      </span>
                    </span>
                  ) : (
                    <span className="text-sm text-muted">—</span>
                  )}
                </Link>
              )
            })}
          </div>
        ) : (
        <table className="w-full table-fixed border-collapse">
          <thead>
            <tr>
              {WEEKDAYS.map((weekday, i) => (
                <th
                  key={weekday}
                  className={`border border-surface-2 py-2 text-sm font-normal ${
                    settings.work_days.includes(i) ? '' : 'text-muted'
                  }`}
                >
                  {weekday}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.map((week, weekIndex) => (
              <tr key={weekIndex}>
                {week.map((date, cellIndex) => {
                  if (!date) return <td key={cellIndex} className="border border-surface-2" />
                  const day = days.get(date)
                  const saldo = day && day.summary.hasRecord ? day.summary.saldoMinutes : null
                  const dayNumber = Number(date.slice(8))
                  const isWorkDay = settings.work_days.includes(cellIndex) // coluna 0=dom ... 6=sáb
                  return (
                    <td key={date} className="h-20 border border-surface-2 align-top">
                      <Link href={`/hoje?date=${date}`} className="block h-full p-1">
                        <span
                          className={`text-lg font-bold ${isWorkDay ? '' : 'text-muted'} ${
                            date === today ? 'text-gold' : ''
                          }`}
                        >
                          {dayNumber}
                          <span className="text-xs text-muted">/{Number(date.slice(5, 7))}</span>
                        </span>
                        {day?.summary.inconsistent && <p className="text-xs text-negative">!</p>}
                        {saldo !== null && !day?.summary.inconsistent && (
                          <p className={`mt-1 text-sm ${saldo < 0 ? 'text-negative' : 'text-positive'}`}>
                            {fmtSigned(saldo)}
                          </p>
                        )}
                      </Link>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        )}
      </div>
    </main>
  )
}
```

- [ ] **Step 6: Verificar manualmente**

Run: `rtk npm run dev` e abrir http://localhost:3000/calendario
Expected: grade do mês atual com saldos verdes/vermelhos nos dias com registro; ‹ › trocam o mês; toggle "Semana" mostra a lista dom→sáb da semana atual e ‹ › passam a andar de 7 em 7 dias; clicar num dia abre `/hoje?date=...`; "Ver detalhado" leva a `/detalhado` (404 até a Task 14).

- [ ] **Step 7: Build e commit**

Run: `rtk npm run build`
Expected: build OK.

```bash
rtk git add -A && rtk git commit -m "feat: calendario mensal com saldo por dia"
```

---

### Task 14: Tela /detalhado

**Files:**
- Create: `src/app/(app)/detalhado/page.tsx`

- [ ] **Step 1: Criar `src/app/(app)/detalhado/page.tsx`**

Filtros via querystring: `mes=YYYY-MM`, `filtro=registro|trabalho|todos` (padrão `registro`), `tag=...`, `desc=1`.

```tsx
import Link from 'next/link'
import { monthGrid, monthLabel, shiftMonth } from '@/lib/calculo/calendar'
import { fmtHM, fmtSigned } from '@/lib/calculo/format'
import { APP_TZ, monthOf, todayLocal, weekdayOf } from '@/lib/calculo/tz'
import { buildDay, loadAllDays, loadSettings } from '@/lib/data'

const WEEKDAYS = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.']

export default async function DetalhadoPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; filtro?: string; tag?: string; desc?: string }>
}) {
  const params = await searchParams
  const today = todayLocal(APP_TZ)
  const month = /^\d{4}-\d{2}$/.test(params.mes ?? '') ? params.mes! : monthOf(today)
  const filtro = params.filtro === 'trabalho' || params.filtro === 'todos' ? params.filtro : 'registro'
  const showDesc = params.desc === '1'
  const tag = params.tag

  const settings = await loadSettings()
  const days = await loadAllDays(settings)

  const allDates = monthGrid(month).flat().filter((date): date is string => date !== null)
  const visible = allDates
    .map((date) => days.get(date) ?? buildDay(date, [], undefined, settings, today, 0))
    .filter((day) => {
      if (filtro === 'registro' && !day.summary.hasRecord) return false
      if (filtro === 'trabalho' && !day.isWorkDay) return false
      if (tag && !day.tags.includes(tag)) return false
      return true
    })

  const allTags = [...new Set([...days.values()].flatMap((day) => day.tags))].sort()
  const qs = (patch: Record<string, string | undefined>) => {
    const search = new URLSearchParams({ mes: month, filtro, ...(tag ? { tag } : {}), ...(showDesc ? { desc: '1' } : {}) })
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) search.delete(key)
      else search.set(key, value)
    }
    return `/detalhado?${search.toString()}`
  }

  return (
    <main>
      <header className="rounded-b-3xl bg-header px-4 pb-6 pt-4">
        <div className="flex items-center justify-between">
          <Link href={qs({ mes: shiftMonth(month, -1) })} className="px-3 py-1 text-2xl">‹</Link>
          <h1 className="text-2xl font-semibold text-gold">{monthLabel(month)}</h1>
          <Link href={qs({ mes: shiftMonth(month, 1) })} className="px-3 py-1 text-2xl">›</Link>
        </div>
      </header>
      <div className="flex flex-col gap-4 p-4">
        <div className="text-center">
          <Link href={`/calendario?mes=${month}`} className="text-sm text-white underline">
            📅 Ver no calendário
          </Link>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Link
            href={qs({ filtro: filtro === 'registro' ? 'todos' : 'registro' })}
            className={`rounded-xl border px-4 py-2 text-sm ${filtro === 'registro' ? 'border-gold text-gold' : 'border-surface-2'}`}
          >
            Com registro
          </Link>
          <Link
            href={qs({ filtro: filtro === 'trabalho' ? 'todos' : 'trabalho' })}
            className={`rounded-xl border px-4 py-2 text-sm ${filtro === 'trabalho' ? 'border-gold text-gold' : 'border-surface-2'}`}
          >
            Dias de trabalho
          </Link>
          <Link
            href={qs({ desc: showDesc ? undefined : '1' })}
            className={`rounded-xl border px-4 py-2 text-sm ${showDesc ? 'border-gold text-gold' : 'border-surface-2'}`}
          >
            Exibir descrições
          </Link>
        </div>
        {allTags.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2">
            <span className="text-sm text-muted">🏷️ Filtro por tag:</span>
            {allTags.map((tagName) => (
              <Link
                key={tagName}
                href={qs({ tag: tag === tagName ? undefined : tagName })}
                className={`rounded-lg px-2 py-1 text-sm ${tag === tagName ? 'bg-accent text-gold' : 'bg-surface'}`}
              >
                {tagName}
              </Link>
            ))}
          </div>
        )}
        {visible.length === 0 && <p className="py-8 text-center text-muted">Nenhum dia para exibir</p>}
        {visible.map((day) => {
          const [, , dayNum] = day.date.split('-')
          const negative = day.summary.saldoMinutes < 0
          return (
            <Link
              key={day.date}
              href={`/hoje?date=${day.date}`}
              className="overflow-hidden rounded-2xl bg-surface"
            >
              <div className="p-4">
                <p className="mb-2 text-center font-semibold">
                  {WEEKDAYS[weekdayOf(day.date)]}, {dayNum} {monthLabel(month).split(' ')[0].slice(0, 3)}.
                </p>
                <div className="flex flex-wrap justify-center gap-3 border-y border-surface-2 py-2 text-sm">
                  {day.punches.length === 0 && <span className="text-muted">sem batidas</span>}
                  {day.punches.map((punch) => (
                    <span key={punch.id}>
                      {punch.direction === 'entrada' ? '➡️' : '⬅️'} {fmtHM(punch.minutes)}
                    </span>
                  ))}
                </div>
                <div className="mt-2 flex justify-between text-sm font-semibold">
                  <span>Tempo trabalhado {fmtHM(day.summary.workedMinutes)}</span>
                  <span className={negative ? 'text-negative' : 'text-positive'}>
                    Saldo {fmtSigned(day.summary.saldoMinutes)}
                  </span>
                </div>
                {day.summary.inconsistent && (
                  <p className="mt-1 text-center text-xs text-negative">Dia inconsistente</p>
                )}
                {showDesc && day.description && (
                  <p className="mt-2 text-center text-sm text-muted">{day.description}</p>
                )}
                {day.tags.length > 0 && (
                  <p className="mt-1 text-center text-xs text-gold">{day.tags.map((t) => `#${t}`).join(' ')}</p>
                )}
              </div>
              <div className={`h-1.5 ${negative ? 'bg-negative' : 'bg-positive'}`} />
            </Link>
          )
        })}
      </div>
    </main>
  )
}
```

- [ ] **Step 2: Verificar manualmente**

Run: `rtk npm run dev` e abrir http://localhost:3000/detalhado
Expected: cards dos dias com registro do mês; filtros alternam; card abre o dia em `/hoje`.

- [ ] **Step 3: Build e commit**

Run: `rtk npm run build`
Expected: build OK.

```bash
rtk git add -A && rtk git commit -m "feat: visao detalhada com filtros e tags"
```

---

### Task 15: Tela /mais (configurações)

**Files:**
- Create: `src/components/settings-form.tsx`, `src/app/(app)/mais/page.tsx`

- [ ] **Step 1: Criar `src/components/settings-form.tsx` (client)**

```tsx
'use client'

import { useState, useTransition } from 'react'
import { updateSettings } from '@/lib/actions/settings'
import { fmtHM } from '@/lib/calculo/format'
import type { Settings } from '@/lib/types'

const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

export function SettingsForm({ settings }: { settings: Settings }) {
  const [workDays, setWorkDays] = useState<number[]>(settings.work_days)
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  return (
    <form
      className="flex flex-col gap-4"
      action={(formData) => {
        startTransition(async () => {
          const goal = String(formData.get('goal') ?? '')
          const [goalH, goalM] = goal.split(':').map(Number)
          const limit = String(formData.get('limit') ?? '')
          const result = await updateSettings({
            daily_goal_minutes: goalH * 60 + goalM,
            work_days: workDays,
            entry_limit_time: limit || null,
            warn_before_minutes: Number(formData.get('warn') ?? 30),
            default_balance_target: formData.get('target') === 'hora_extra' ? 'hora_extra' : 'banco',
          })
          setMessage(result.ok ? 'Configurações salvas' : (result.error ?? 'erro'))
        })
      }}
    >
      {message && <p className="rounded-lg bg-surface px-3 py-2 text-center text-sm">{message}</p>}

      <label className="flex items-center justify-between rounded-xl bg-surface px-4 py-3">
        <span>Meta diária</span>
        <input name="goal" type="time" defaultValue={fmtHM(settings.daily_goal_minutes)} className="rounded bg-surface-2 px-2 py-1" />
      </label>

      <div className="rounded-xl bg-surface px-4 py-3">
        <p className="mb-2">Dias de trabalho</p>
        <div className="flex justify-between">
          {WEEKDAYS.map((label, index) => (
            <button
              key={label}
              type="button"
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

- [ ] **Step 2: Criar `src/app/(app)/mais/page.tsx`**

```tsx
import { SettingsForm } from '@/components/settings-form'
import { signOut } from '@/lib/actions/auth'
import { fmtHM, fmtSigned } from '@/lib/calculo/format'
import { bancoTotal, horaExtraTotal } from '@/lib/calculo/month'
import { loadAllDays, loadSettings, toDayTotals } from '@/lib/data'

export default async function MaisPage() {
  const settings = await loadSettings()
  const days = await loadAllDays(settings)
  const totals = toDayTotals(days)

  return (
    <main>
      <header className="rounded-b-3xl bg-header px-4 pb-6 pt-4">
        <h1 className="text-center text-2xl font-semibold">Mais</h1>
        <div className="mt-4 grid grid-cols-2 text-center">
          <div>
            <p className="text-sm text-muted">Banco de horas</p>
            <p className="text-xl font-bold text-positive">{fmtSigned(bancoTotal(totals))}</p>
          </div>
          <div>
            <p className="text-sm text-muted">Hora extra acumulada</p>
            <p className="text-xl font-bold text-gold">{fmtHM(horaExtraTotal(totals))}</p>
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

- [ ] **Step 3: Verificar manualmente**

Run: `rtk npm run dev` e abrir http://localhost:3000/mais
Expected: alterar meta para 08:48 muda o saldo em /hoje e /calendario; limite de entrada configurado faz o banner aparecer em /hoje na janela de aviso; logout volta para /login.

- [ ] **Step 4: Build e commit**

Run: `rtk npm run build`
Expected: build OK.

```bash
rtk git add -A && rtk git commit -m "feat: configuracoes, hora extra acumulada e logout"
```

---

### Task 16: PWA (manifest + service worker)

**Files:**
- Create: `src/app/manifest.ts`, `public/icon.svg`, `public/sw.js`, `src/components/sw-register.tsx`
- Modify: `src/app/layout.tsx`

- [ ] **Step 1: Criar `public/icon.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="96" fill="#3b2273"/>
  <circle cx="256" cy="256" r="150" fill="none" stroke="#f5b70f" stroke-width="28"/>
  <line x1="256" y1="256" x2="256" y2="160" stroke="#fff" stroke-width="24" stroke-linecap="round"/>
  <line x1="256" y1="256" x2="330" y2="290" stroke="#fff" stroke-width="24" stroke-linecap="round"/>
</svg>
```

- [ ] **Step 2: Criar `src/app/manifest.ts`**

```ts
import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'BaterPonto',
    short_name: 'BaterPonto',
    description: 'Controle de ponto pessoal',
    start_url: '/hoje',
    display: 'standalone',
    background_color: '#170d2b',
    theme_color: '#3b2273',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  }
}
```

- [ ] **Step 3: Criar `public/sw.js` (mínimo, prepara o Web Push da fase 2)**

```js
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', () => {}) // rede direta; cache offline fica para a fase 2
```

- [ ] **Step 4: Criar `src/components/sw-register.tsx` e registrar no layout**

`src/components/sw-register.tsx`:
```tsx
'use client'

import { useEffect } from 'react'

export function SwRegister() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
  }, [])
  return null
}
```

Em `src/app/layout.tsx`, importe e renderize `<SwRegister />` logo antes do `</body>` (dentro do `<body>`):
```tsx
import { SwRegister } from '@/components/sw-register'
// ... dentro do body, após o <div>:
        <SwRegister />
```

- [ ] **Step 5: Verificar e commit**

Run: `rtk npm run build`
Expected: build OK; em runtime, DevTools → Application mostra manifest e SW registrado.

```bash
rtk git add -A && rtk git commit -m "feat: PWA com manifest e service worker minimo"
```

---

### Task 17: Verificação final

- [ ] **Step 1: Rodar toda a suíte e o build**

Run: `rtk vitest run`
Expected: todos os testes passando.

Run: `rtk npm run build`
Expected: build sem erros.

- [ ] **Step 2: Smoke test manual (roteiro)**

Com `rtk npm run dev`:
1. Cadastrar usuário novo → cai em /hoje vazio.
2. Bater agora (entrada) → aparece na lista; bater agora de novo → saída; total e saldo atualizam.
3. Adicionar batida manual em dia anterior (via ‹) com entrada e saída → saldo do dia calculado; calendário mostra o valor no dia.
4. Deixar entrada sem saída num dia passado → badge de inconsistente em /hoje e "!" no calendário; banco de horas não muda.
5. Alternar destino do dia para "Hora extra" → banco de horas cai, hora extra em /mais sobe.
6. Configurar limite de entrada alguns minutos no futuro em /mais → banner âmbar em /hoje com contagem; após passar o horário → banner vermelho.
7. /detalhado: filtros "Com registro" / "Dias de trabalho" e tag funcionam.
8. Segundo usuário cadastrado não vê dados do primeiro (RLS).

- [ ] **Step 3: Commit final**

```bash
rtk git add -A && rtk git commit -m "chore: verificacao final do MVP"
```

---

## Fora deste plano (fase 2)

- Web Push do limite de entrada (Edge Function + cron no Supabase, assinatura push no SW).
- Cache offline no service worker.
- Deploy na Vercel (conectar repo GitHub, setar as duas env vars).
