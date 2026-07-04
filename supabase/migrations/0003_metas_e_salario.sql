create type banco_goal_type as enum ('acumulado', 'mensal');

alter table public.settings
  add column banco_goal_minutes int check (banco_goal_minutes is null or banco_goal_minutes between 0 and 100000),
  add column banco_goal_type banco_goal_type not null default 'acumulado',
  add column monthly_salary_cents int check (monthly_salary_cents is null or monthly_salary_cents >= 0),
  add column overtime_percent int not null default 50 check (overtime_percent between 0 and 300);
