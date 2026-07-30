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
  subject text,
  unit text,
  summary text not null,
  level text not null check (level in ('understood', 'unsure', 'needHelp')),
  recorded_date date,
  recorded_at timestamptz,
  submitted_at text not null,
  created_at timestamptz not null default now()
);

alter table public.learning_entries add column if not exists subject text;
alter table public.learning_entries add column if not exists unit text;
alter table public.learning_entries add column if not exists recorded_date date;
alter table public.learning_entries add column if not exists recorded_at timestamptz;

update public.learning_entries as entry
set
  subject = coalesce(entry.subject, session.subject),
  unit = coalesce(entry.unit, session.unit),
  recorded_date = coalesce(entry.recorded_date, session.date),
  recorded_at = coalesce(entry.recorded_at, entry.created_at)
from public.learning_sessions as session
where entry.session_id = session.id;

alter table public.learning_sessions enable row level security;
alter table public.learning_entries enable row level security;

drop policy if exists "public can read learning sessions" on public.learning_sessions;
drop policy if exists "public can insert learning sessions" on public.learning_sessions;
drop policy if exists "public can update learning sessions" on public.learning_sessions;
drop policy if exists "public can read learning entries" on public.learning_entries;
drop policy if exists "public can insert learning entries" on public.learning_entries;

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
create index if not exists learning_entries_subject_date_idx
  on public.learning_entries(subject, recorded_date);
create index if not exists learning_entries_unit_idx on public.learning_entries(unit);

insert into public.learning_sessions (id, subject, unit, date, active)
values
  ('s1', '수학', '분수의 나눗셈', current_date, true),
  ('s2', '국어', '주장과 근거', current_date, true),
  ('s3', '과학', '우리 몸의 구조와 기능', current_date, true),
  ('s4', '사회', '우리 국토의 모습', current_date, true),
  ('s5', '영어', 'What Do You Do on Weekends?', current_date, true)
on conflict (id) do update
set
  subject = excluded.subject,
  unit = excluded.unit,
  date = excluded.date,
  active = excluded.active;
