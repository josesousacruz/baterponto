# BaterPonto

Aplicativo de **registro de ponto** com autenticação, metas de horas, cálculo de salário e notificações push — construído em **Next.js 15 + React 19 + Supabase**, com testes automatizados em Vitest.

![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3FCF8E?logo=supabase&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![Vitest](https://img.shields.io/badge/testes-Vitest-6E9F18?logo=vitest&logoColor=white)

## Funcionalidades

- Registro de batidas de ponto com proteção contra duplo registro (regra no banco, migration `no_double_tap`)
- Metas de horas e cálculo de salário por período
- Configuração de horário de trabalho
- Notificações push (Web Push) para lembretes de batida
- Autenticação completa com Supabase Auth (login, recuperação de senha) via `@supabase/ssr`
- PWA com manifest — instalável no celular

## Stack

| Camada | Tecnologias |
|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript 5.8 |
| Backend/Dados | Supabase (PostgreSQL + Auth + RLS), migrations SQL versionadas |
| Validação | Zod |
| UI | Tailwind CSS 4, Lucide Icons |
| Qualidade | Vitest (testes unitários), middleware de proteção de rotas |

## Arquitetura

```
src/
├── app/
│   ├── (app)/        # rotas autenticadas
│   ├── auth/         # callbacks de autenticação
│   ├── login/        # entrada
│   └── recuperar/    # recuperação de senha
├── components/
├── lib/              # clientes Supabase, domínio
└── middleware.ts     # guarda de sessão SSR
supabase/
└── migrations/       # 0001_initial ... 0005_horario (schema versionado)
```

## Rodando localmente

```bash
git clone https://github.com/josesousacruz/baterponto.git
cd baterponto
cp .env.example .env.local   # preencha com seu projeto Supabase
npm install
npm run dev
```

## Testes

```bash
npm test
```

---

Desenvolvido por [José Almir Sousa Cruz Filho](https://github.com/josesousacruz) com fluxo **AI-First** (Claude Code + Specification-Driven Development).
