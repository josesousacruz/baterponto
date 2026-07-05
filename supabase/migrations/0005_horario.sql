-- Meta por horário: entrada prevista, saída prevista e duração do almoço.
-- daily_goal_minutes e entry_limit_time passam a ser derivados desses (mantidos em sincronia pela app).
alter table public.settings
  add column scheduled_start time not null default '08:00:00',
  add column scheduled_end time not null default '17:00:00',
  add column lunch_minutes int not null default 60 check (lunch_minutes between 0 and 480);

-- Backfill preservando a meta e o limite de entrada já existentes:
-- scheduled_start = limite de entrada atual (ou 08:00); scheduled_end = start + almoço + meta atual.
update public.settings set
  scheduled_start = coalesce(entry_limit_time, time '08:00:00'),
  lunch_minutes = 60,
  scheduled_end = coalesce(entry_limit_time, time '08:00:00') + make_interval(mins => 60 + daily_goal_minutes);
