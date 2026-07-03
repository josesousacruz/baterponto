# BaterPonto — Design (2026-07-02)

Recriação web de um app mobile de controle de ponto pessoal. Réplica fiel do visual original (tema roxo escuro, largura mobile), como PWA.

## Decisões de produto

- **Público:** multiusuário individual — cada usuário registra e vê apenas o próprio ponto. Cadastro aberto (e-mail + senha).
- **Sem migração:** começa do zero, sem importar histórico do app antigo.
- **Escopo do MVP:**
  1. Núcleo de ponto: batidas entrada/saída, saldo do dia vs meta, banco de horas, calendário mensal.
  2. Visão detalhada com filtros, tags e descrições.
  3. Hora extra como destino alternativo do saldo do dia.
  4. Limite de atraso na entrada com aviso visual (contagem regressiva). Web Push fica para a fase 2.
- **Fora do MVP:** múltiplos perfis/empregos por usuário, notificação push, exportação de relatórios.

## Arquitetura

- **Next.js 15 (App Router) + TypeScript + Tailwind CSS**, deploy na Vercel.
- **Supabase:** Auth (e-mail/senha com recuperação), Postgres com RLS, migrations versionadas em `supabase/migrations/`.
- Leituras em Server Components; escritas em Server Actions com validação Zod.
- Regras de negócio em `lib/calculo/` — funções TypeScript puras, testadas com Vitest.
- PWA desde o início (manifest + service worker), preparando o Web Push da fase 2.
- Datas persistidas em UTC; exibição no fuso do usuário (America/Bahia).

## Modelo de dados

Todas as tabelas têm `user_id → auth.users` e RLS "o usuário só acessa as próprias linhas".

### `settings` (1 por usuário)
| Campo | Tipo | Padrão | Descrição |
|---|---|---|---|
| `daily_goal_minutes` | int | 480 | Meta diária (08:00) |
| `work_days` | int[] | seg–sex | Dias da semana de trabalho |
| `entry_limit_time` | time | null | Horário-limite de entrada (ex.: 08:10) |
| `warn_before_minutes` | int | 30 | Início do aviso antes do limite |
| `default_balance_target` | enum | `banco` | Destino padrão do saldo: `banco` \| `hora_extra` |

### `punches` (cada batida)
| Campo | Tipo | Descrição |
|---|---|---|
| `punched_at` | timestamptz | Momento da batida |
| `direction` | enum | `entrada` \| `saida` |
| `note` | text | Descrição opcional |
| `manual` | bool | true se digitada, false se "bater agora" |

### `day_records` (1 por dia com registro)
| Campo | Tipo | Descrição |
|---|---|---|
| `date` | date | Dia (único por usuário) |
| `balance_target` | enum | `banco` \| `hora_extra` |
| `tags` | text[] | Tags do dia |
| `description` | text | Descrição do dia |

**Nada de valores derivados no banco** (saldo, total trabalhado, acumulados): tudo é calculado a partir das batidas pela lib de cálculo.

## Regras de cálculo (`lib/calculo/`)

- Batidas do dia, ordenadas, formam pares entrada→saída. Tempo trabalhado = soma dos pares; intervalos = lacunas entre pares.
- **Saldo do dia** = trabalhado − meta (somente em dia de trabalho). Dia de trabalho sem registro = saldo zero (não desconta a meta, igual ao app original).
- **Saldo do mês** = soma dos saldos dos dias do mês.
- **Banco de horas** = acumulado geral (todos os meses) dos saldos com `balance_target = banco`. Saldos com destino `hora_extra` somam num total separado e não entram no banco — exceto dias com saldo negativo: o déficit desconta do banco mesmo com destino hora extra (hora extra só acumula positivos).
- **Jornada em andamento** (entrada sem saída no dia atual): saldo parcial, "Faltam HH:MM" e % da meta calculados ao vivo no cliente.
- **Dia inconsistente** (nº ímpar de batidas em dia passado): marcado na UI pedindo correção; excluído do banco de horas até corrigir.
- **Turno noturno não suportado no MVP:** os pares entrada→saída são sempre dentro do mesmo dia; uma entrada sem saída até a meia-noite vira dia inconsistente no dia seguinte.

## Telas

Layout ~420px centralizado, tema roxo escuro, saldos positivos em verde e negativos em vermelho. Navegação inferior fixa: **Calendário / Hoje / Mais**.

- **/hoje** (inicial): cabeçalho Total horas · Saldo do dia · Banco de horas; barra de progresso "Faltam HH:MM · % · Meta 08:00"; lista de batidas com intervalos; botão **+** flutuante (bater agora ou horário manual); editar/excluir batida; seletor "Enviar saldo do dia para: Banco de horas | Hora extra"; setas ‹ › entre dias; banner de limite de entrada.
- **/calendario**: visões mês (grade com saldo por dia) e semana; cabeçalho Total horas · Saldo do mês · Banco de horas; clique no dia abre /hoje daquele dia.
- **/detalhado**: cards por dia (batidas, tempo trabalhado, saldo) com filtros "Com registro" / "Dias de trabalho", filtro por tag, exibir descrições.
- **/mais**: configurações (meta, dias de trabalho, limite de entrada, destino padrão), total de hora extra acumulada, logout.
- **/login**: entrar, cadastrar, recuperar senha (Supabase Auth).

## Limite de atraso na entrada

Em dia de trabalho, antes da primeira entrada do dia, na tela /hoje:

- De `entry_limit_time − warn_before_minutes` até o limite: banner âmbar "Faltam **X min** para o limite de entrada (HH:MM)", contagem ao vivo.
- Após o limite sem entrada: banner vermelho "Limite ultrapassado há **X min**".
- **Fase 2:** Web Push via service worker, agendado por Edge Function (cron do Supabase) nos dias de trabalho.

## Tratamento de erros

- Server Actions validam entrada com Zod e retornam erros tipados; UI exibe toast — nenhuma falha silenciosa.
- Regras de integridade: saída antes da entrada correspondente, batidas duplicadas no mesmo minuto e dias inconsistentes são bloqueados ou sinalizados na UI.

## Testes

- **Vitest** na lib de cálculo: pares e intervalos, dia ímpar, jornada em andamento, entrada sem saída na virada de dia (vira inconsistente), banco vs hora extra, saldo do mês/acumulado.
- Validação das Server Actions (Zod) com testes de casos inválidos.
- Smoke test manual do fluxo completo antes de cada entrega.
