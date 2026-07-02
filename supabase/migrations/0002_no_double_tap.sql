-- Bloqueia double-tap: duas batidas do mesmo usuário, mesma direção, no mesmo minuto.
create unique index punches_no_double_tap
  on public.punches (user_id, direction, date_trunc('minute', punched_at at time zone 'UTC'));
