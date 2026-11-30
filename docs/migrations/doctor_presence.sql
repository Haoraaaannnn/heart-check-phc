-- Tracks verified doctor login sessions for Transfer assignment eligibility.
create table if not exists public.doctor_presence (
  auth_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null,
  last_seen_at timestamptz not null default now(),
  primary key (auth_id, session_id)
);

create index if not exists doctor_presence_last_seen_idx
  on public.doctor_presence (last_seen_at desc);

alter table public.doctor_presence enable row level security;

revoke all on public.doctor_presence from anon, authenticated;
grant all on public.doctor_presence to service_role;
