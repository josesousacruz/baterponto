# BaterPonto — Melhorias de UX (2026-07-03)

Evolução da experiência do MVP (já mesclado na master). Mantém a arquitetura server-first auditada; adiciona navegação instantânea, metas de banco de horas, valores de hora extra em R$, batidas nomeadas, tema vibrante e feedback celebratório. Base: [2026-07-02-baterponto-design.md](2026-07-02-baterponto-design.md).

## Decisões de produto

- **Áreas alvo (escolhidas pelo usuário):** feedback das ações, polimento visual, fluidez/navegação, clareza das informações.
- **Direção visual:** vibrante (gradientes, glow, ícones preenchidos).
- **Feedback ao bater:** batida otimista (aparece na hora) + animação celebratória + toast.
- **Fluidez:** navegação de dia instantânea (dados já no cliente), swipe entre dias, atalho "Hoje".
- **Meta de banco de horas:** definida pelo usuário — alvo em minutos + tipo `acumulado` (progresso total) ou `mensal` (reseta na virada do mês). Tipo "com data limite" fica fora deste escopo.
- **Hora extra em R$:** salário mensal + adicional % (padrão 50%), valor-hora = salário ÷ 220 (CLT).
- **Batidas nomeadas:** as 4 primeiras do dia = Entrada, Início almoço, Fim almoço, Saída; extras (5ª+) viram pares genéricos.
- **Fora deste escopo:** meta com prazo/data limite, múltiplos empregos, exportação, Web Push (fase 2).

## Arquitetura

- **Navegação instantânea (híbrida):** `hoje/page.tsx` continua Server Component (auth, `loadAllDays`, `loadSettings`) e entrega o **mapa completo de dias já computado** a um novo componente client `HojeClient`, dono da tela. Trocar de dia = trocar estado local (0 ida ao servidor); a URL acompanha via `history.replaceState`. Batidas continuam via Server Actions; a revalidação existente renova as props e o `HojeClient` reconcilia mantendo o dia em foco.
- Nenhuma dependência de data-fetching nova (sem React Query/SWR). Regras de negócio continuam em `lib/calculo/` puro e testado.
- Ícones via biblioteca de ícones SVG (Heroicons solid) — substituem os emojis.

## Modelo de dados

Migration `0003_metas_e_salario.sql` — colunas novas em `settings`:

| Campo | Tipo | Padrão | Descrição |
|---|---|---|---|
| `banco_goal_minutes` | int | null | Alvo de banco de horas (null = sem meta) |
| `banco_goal_type` | enum `acumulado`\|`mensal` | `acumulado` | Como o alvo é medido |
| `monthly_salary_cents` | int | null | Salário mensal em centavos (null = não informado) |
| `overtime_percent` | int | 50 | Adicional de hora extra (%) |

Sem novas tabelas. `punches` e `day_records` inalterados — os papéis das batidas são derivados da ordem, não persistidos.

## Regras de cálculo (novos módulos puros + testes)

### `lib/calculo/forecast.ts`
- `exitForecast({ punches, goalMinutes, nowMinutes })`: em jornada em andamento (última batida é entrada aberta), `saída prevista = nowMinutes + (goalMinutes − trabalhadoAteAgora)`. Retorna `null` se não há jornada aberta (sem entrada não dá para prever) ou se a meta já foi cumprida (então UI mostra "✓ Meta cumprida").

### `lib/calculo/roles.ts`
- `punchRoles(punches)`: dado as batidas ordenadas do dia, atribui papéis às 4 primeiras — `entrada`, `inicio_almoco`, `fim_almoco`, `saida` — e marca as demais como `extra`. Papel é rótulo/ícone de UI; não altera o cálculo de pares (que continua entrada/saída puro por `direction`).

### `lib/calculo/goal.ts`
- `bancoProgress({ days, goalMinutes, goalType, month })`: retorna `{ current, target, pct }`. `acumulado` = `bancoTotal(days)`; `mensal` = soma das contribuições ao banco só do mês corrente. `pct` limitado a [0,1]; `target` null → progresso indefinido (UI convida a definir meta).
- `bancoHoje(daySummary, balanceTarget)`: contribuição do dia ao banco, coerente com `bancoTotal` — dia inconsistente = 0; destino `banco` = saldo do dia; destino `hora_extra` = `min(0, saldo)` (o déficit desconta do banco, mas o positivo vai para hora extra).

### `lib/calculo/dinheiro.ts`
- `hourlyRateCents(monthlySalaryCents)` = `round(monthlySalaryCents / 220)`.
- `overtimeValueCents(minutes, monthlySalaryCents, overtimePercent)` = `round(hourlyRate × (minutes/60) × (1 + pct/100))`. Só minutos positivos. Arredondamento em centavos.
- `fmtBRL(cents)` → `"R$ 61,36"`.

## Telas

### /hoje (reescrita como HojeClient)
- **Barra de meta** sob o cabeçalho: `Banco 12:40 / 40:00 · 32%` com barra de progresso da meta completa; chip **"Banco hoje: +00:31"** (contribuição do dia, ao vivo). Sem meta definida → cartão "Defina sua meta de banco de horas →" apontando para /mais.
- **Chip de saída prevista** na barra de progresso do dia: "🕔 Saída prevista 17:23", atualizado no tick de 30s; vira "✓ Meta cumprida" ao atingir; ausente sem jornada aberta.
- **Faixa semanal** (`WeekStrip`): dom–sáb com saldo por dia (verde/vermelho, "—" sem registro, "!" inconsistente), hoje contornado em dourado; clique troca o dia instantaneamente.
- **Batidas nomeadas:** rótulo + ícone por papel (Entrada, Início almoço, Fim almoço, Saída); extras genéricos.
- **Bater ponto (botão único):** o FAB abre uma folha única "Registrar {papel}" com um campo de horário grande. Em "hoje", o campo mostra o **horário atual ao vivo** (atualiza a cada segundo, indicador "● ao vivo") pré-preenchido e editável — confirma antes de registrar. Se não editar, usa o horário real do servidor (`punchNow`); se editar, ou em dia passado (campo em branco para digitar a batida que faltou), usa `addPunch`. Direção derivada por paridade; sem seletor de entrada/saída nem formulário separado.
- **Hora extra do dia** (quando destino = hora extra): "Hora extra do dia +00:45 · R$ 15,34".
- **Navegação:** setas ‹ ›, swipe horizontal (limiar ~60px, desliza o conteúdo), aba "Hoje" volta ao dia atual — tudo client-side, instantâneo.
- **Feedback:** batida otimista com `useOptimistic` (aparece na hora, pulso verde/rosa no card, "pop" no botão), toast de sucesso ("Início do almoço registrado às 12:55"); erro reverte + toast vermelho.

### /calendario
- Cada célula mostra a contribuição do dia ao banco; dias com hora extra positiva em dourado.
- Cabeçalho ganha o progresso da meta (mesma barra do Hoje).

### /mais
- **Meta de banco:** alvo (HH:MM) + tipo (acumulado/mensal).
- **Salário e hora extra:** salário mensal (R$) + adicional % → mostra "Hora extra: 03:00 · R$ 61,36 a receber".

## Visual (tema vibrante)

- Gradientes no header e cards; glow no FAB dourado e nos saldos positivos; ícones preenchidos.
- Transições suaves entre telas e ao trocar de dia (deslize na direção do gesto).
- Tokens no `globals.css` existente; sem quebrar contraste/acessibilidade (manter aria-pressed, labels).

## Toast (componente próprio, sem lib)

- Provider client no layout do grupo `(app)`; fila simples, auto-dismiss (~3s), variantes sucesso/erro. Server Actions retornam `ActionResult` como hoje; o HojeClient dispara o toast a partir do resultado — mantém "nenhuma falha silenciosa".

## Tratamento de erros

- Batida otimista reverte o estado local se a action falhar; toast vermelho com a mensagem tipada.
- Salário/meta inválidos: validação Zod nas actions (valores não-negativos, % em [0,300]); mensagens pt-BR.

## Testes

- **Vitest** nos novos módulos: `exitForecast` (jornada aberta, meta cumprida, sem entrada), `punchRoles` (4 papéis + extras, dia incompleto), `bancoProgress` (acumulado × mensal, sem meta, clamp), `bancoHoje`, `dinheiro` (valor-hora, arredondamento, positivos só, fmtBRL).
- Smoke test manual: navegação instantânea/​swipe, batida otimista + toast, barra de meta, R$ de hora extra, papéis das batidas.
