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
