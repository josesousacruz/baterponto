-- Assinaturas Web Push por usuário/dispositivo
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
create policy "own push subscriptions" on public.push_subscriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Controle de envio: no máximo 1 aviso de limite de entrada por usuário por dia
create table public.entry_limit_notifications (
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  notified_at timestamptz not null default now(),
  primary key (user_id, date)
);
-- RLS ligado e sem policy: só a Edge Function (service role, bypass) escreve/lê.
alter table public.entry_limit_notifications enable row level security;
