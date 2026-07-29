create table if not exists public.learning_sessions (
  id text primary key,
  subject text not null,
  unit text not null,
  date date not null default current_date,
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.learning_entries (
  id text primary key,
  session_id text not null references public.learning_sessions(id) on delete cascade,
  student text not null,
  summary text not null,
  level text not null check (level in ('understood', 'unsure', 'needHelp')),
  submitted_at text not null,
  created_at timestamptz not null default now()
);

alter table public.learning_sessions enable row level security;
alter table public.learning_entries enable row level security;

create policy "public can read learning sessions"
  on public.learning_sessions for select to anon using (true);
create policy "public can insert learning sessions"
  on public.learning_sessions for insert to anon with check (true);
create policy "public can update learning sessions"
  on public.learning_sessions for update to anon using (true) with check (true);

create policy "public can read learning entries"
  on public.learning_entries for select to anon using (true);
create policy "public can insert learning entries"
  on public.learning_entries for insert to anon with check (true);

create index if not exists learning_entries_session_id_idx on public.learning_entries(session_id);
