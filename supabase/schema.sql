-- ============================================================================
-- CampusHub — Supabase PostgreSQL schema
-- ============================================================================
-- Companion to the React app in ../src. Maps the TypeScript models in
-- src/types.ts (Subject, Task, ClassSession, Exam, Announcement, Settings)
-- to tables owned by each authenticated user, secured with Row Level Security.
--
-- Design notes
--   * Passwords are NEVER stored here — Supabase Auth (auth.users) owns them.
--   * User-facing *scheduled* times (class at 08:30, exam at 10:00, task due
--     at 16:00) are wall-clock local semantics, so they are stored as
--     DATE + TIME columns. This preserves the app's local-naive
--     "YYYY-MM-DDTHH:mm" behaviour exactly, with no timezone drift.
--   * True instants (completed_at, read_at, published_at, created_at,
--     updated_at) use timestamptz.
--   * All user-owned tables use uuid primary keys with gen_random_uuid()
--     defaults; subjects additionally keep an optional legacy_id so the
--     one-time localStorage migration can preserve string ids ('cs301' …).
-- ============================================================================

create extension if not exists pgcrypto; -- gen_random_uuid()

-- ----------------------------------------------------------------------------
-- Shared helpers
-- ----------------------------------------------------------------------------

-- Keeps updated_at honest on every UPDATE.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- profiles  (1:1 extension of auth.users)
-- ----------------------------------------------------------------------------
create table public.profiles (
  id               uuid        primary key references auth.users (id) on delete cascade,
  full_name        text        not null default '',
  email            text,       -- mirrored from auth.users for convenience only
  theme            text        not null default 'system'
                               check (theme in ('light', 'dark', 'system')),
  week_starts_on   smallint    not null default 1 check (week_starts_on in (0, 1)),
  notify_deadlines boolean     not null default true,
  notify_exams     boolean     not null default true,
  show_weekends    boolean     not null default false,
  profile_visible  boolean     not null default true,
  is_admin         boolean     not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on table public.profiles is
  'Per-user profile and preferences (Settings page). 1:1 with auth.users; password never stored here.';

-- Auto-create a profile whenever a user signs up (email or OAuth).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- subjects  (per-user)
-- ----------------------------------------------------------------------------
create table public.subjects (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null references auth.users (id) on delete cascade,
  code        text        not null,                 -- e.g. 'CS301'
  name        text        not null,                 -- e.g. 'Database Management Systems'
  short_name  text        not null default '',      -- e.g. 'DBMS'
  faculty     text        not null default '',
  credits     smallint    not null default 0 check (credits between 0 and 10),
  color       text        not null default '#3e5c82'
                          check (color ~ '^#[0-9a-fA-F]{6}$'),
  attendance  smallint    not null default 0 check (attendance between 0 and 100),
  legacy_id   text,                                 -- string id from the localStorage seed ('cs301'), migration only
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  unique (user_id, code),                           -- one CS301 per user
  unique (user_id, legacy_id)                       -- idempotent migration
);

create index subjects_user_idx      on public.subjects (user_id);
create index subjects_user_code_idx on public.subjects (user_id, code);

create trigger subjects_set_updated_at
  before update on public.subjects
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- tasks  (per-user, FK → subjects)
-- ----------------------------------------------------------------------------
create table public.tasks (
  id            uuid        primary key default gen_random_uuid(),
  user_id       uuid        not null references auth.users (id) on delete cascade,
  subject_id    uuid        not null references public.subjects (id) on delete cascade,
  title         text        not null check (length(btrim(title)) between 1 and 300),
  kind          text        not null default 'assignment'
                            check (kind in ('assignment', 'lab', 'reading', 'revision', 'project')),
  priority      text        not null default 'medium'
                            check (priority in ('high', 'medium', 'low')),
  status        text        not null default 'todo'
                            check (status in ('todo', 'in-progress', 'completed')),
  -- Wall-clock local schedule (replaces the naive dueAt string losslessly)
  due_date      date        not null,
  due_time      time        not null default '17:00',
  completed_at  timestamptz,   -- set when status → 'completed'; null otherwise
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  -- Completed tasks must carry a completion timestamp.
  constraint tasks_completed_has_timestamp
    check (status <> 'completed' or completed_at is not null)
);

create index tasks_user_due_idx     on public.tasks (user_id, due_date, due_time);
create index tasks_user_status_idx  on public.tasks (user_id, status);
create index tasks_user_subject_idx on public.tasks (user_id, subject_id);
create index tasks_completed_idx    on public.tasks (user_id, completed_at)
  where completed_at is not null;   -- feeds the weekly-completion chart

create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- class_sessions  (per-user weekly timetable, FK → subjects)
-- ----------------------------------------------------------------------------
-- DECISION: per-user (not shared). This is a single-student planner; each
-- account owns its own weekly grid. Promoting to shared/institutional data
-- later only requires moving rows to an owner + read policy, not a migration
-- of columns.
create table public.class_sessions (
  id           uuid        primary key default gen_random_uuid(),
  user_id      uuid        not null references auth.users (id) on delete cascade,
  subject_id   uuid        not null references public.subjects (id) on delete cascade,
  day_of_week  smallint    not null check (day_of_week between 0 and 6), -- 0=Sun … 6=Sat (matches ClassSession.day)
  start_time   time        not null,
  end_time     time        not null,
  room         text        not null default '',
  kind         text        not null default 'lecture'
                           check (kind in ('lecture', 'lab', 'tutorial')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint class_sessions_time_order check (end_time > start_time)
);

create index class_sessions_user_day_idx     on public.class_sessions (user_id, day_of_week, start_time);
create index class_sessions_user_subject_idx on public.class_sessions (user_id, subject_id);

create trigger class_sessions_set_updated_at
  before update on public.class_sessions
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- exams  (per-user, FK → subjects)
-- ----------------------------------------------------------------------------
create table public.exams (
  id             uuid        primary key default gen_random_uuid(),
  user_id        uuid        not null references auth.users (id) on delete cascade,
  subject_id     uuid        not null references public.subjects (id) on delete cascade,
  title          text        not null check (length(btrim(title)) between 1 and 300),
  exam_date      date        not null,
  exam_time      time        not null default '09:00',
  venue          text        not null default '',
  syllabus_units smallint    not null default 1 check (syllabus_units >= 1),
  units_studied  smallint    not null default 0 check (units_studied >= 0),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  constraint exams_units_within_syllabus check (units_studied <= syllabus_units)
);

create index exams_user_date_idx     on public.exams (user_id, exam_date, exam_time);
create index exams_user_subject_idx  on public.exams (user_id, subject_id);

create trigger exams_set_updated_at
  before update on public.exams
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- announcements  (SHARED: readable by every authenticated user)
-- ----------------------------------------------------------------------------
-- Written by faculty/admins (or the service_role for seeded content).
-- The per-user "read" flag from the current app moves to announcement_reads.
create table public.announcements (
  id           uuid        primary key default gen_random_uuid(),
  title        text        not null check (length(btrim(title)) between 1 and 300),
  body         text        not null default '',
  category     text        not null default 'department'
                           check (category in ('exam', 'assignment', 'lab', 'department')),
  published_at timestamptz not null default now(),
  created_by   uuid        references auth.users (id) on delete set null, -- null for service_role-seeded notices
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index announcements_published_idx on public.announcements (published_at desc);

create trigger announcements_set_updated_at
  before update on public.announcements
  for each row execute function public.set_updated_at();

-- Per-user read state. A row exists ⇔ the user has read the announcement;
-- "mark all read" = bulk insert, "mark unread" = delete.
create table public.announcement_reads (
  announcement_id uuid        not null references public.announcements (id) on delete cascade,
  user_id         uuid        not null references auth.users (id) on delete cascade,
  read_at         timestamptz not null default now(),

  primary key (announcement_id, user_id)        -- at most one read-state per user per announcement
);

create index announcement_reads_user_idx on public.announcement_reads (user_id);

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
alter table public.profiles            enable row level security;
alter table public.subjects            enable row level security;
alter table public.tasks               enable row level security;
alter table public.class_sessions      enable row level security;
alter table public.exams               enable row level security;
alter table public.announcements       enable row level security;
alter table public.announcement_reads  enable row level security;

-- ---- profiles: see and edit only your own -----------------------------------
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (id = auth.uid());

create policy "profiles_update_own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Insert happens via the on_auth_user_created trigger (security definer);
-- no client insert/delete policy on purpose.

-- ---- per-user academic data: full CRUD, scoped to owner --------------------
-- subjects
create policy "subjects_select_own" on public.subjects
  for select to authenticated using (user_id = auth.uid());
create policy "subjects_insert_own" on public.subjects
  for insert to authenticated with check (user_id = auth.uid());
create policy "subjects_update_own" on public.subjects
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "subjects_delete_own" on public.subjects
  for delete to authenticated using (user_id = auth.uid());

-- tasks
create policy "tasks_select_own" on public.tasks
  for select to authenticated using (user_id = auth.uid());
create policy "tasks_insert_own" on public.tasks
  for insert to authenticated with check (user_id = auth.uid());
create policy "tasks_update_own" on public.tasks
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "tasks_delete_own" on public.tasks
  for delete to authenticated using (user_id = auth.uid());

-- class_sessions
create policy "class_sessions_select_own" on public.class_sessions
  for select to authenticated using (user_id = auth.uid());
create policy "class_sessions_insert_own" on public.class_sessions
  for insert to authenticated with check (user_id = auth.uid());
create policy "class_sessions_update_own" on public.class_sessions
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "class_sessions_delete_own" on public.class_sessions
  for delete to authenticated using (user_id = auth.uid());

-- exams
create policy "exams_select_own" on public.exams
  for select to authenticated using (user_id = auth.uid());
create policy "exams_insert_own" on public.exams
  for insert to authenticated with check (user_id = auth.uid());
create policy "exams_update_own" on public.exams
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "exams_delete_own" on public.exams
  for delete to authenticated using (user_id = auth.uid());

-- ---- announcements: everyone authenticated reads; admins manage ------------
create policy "announcements_select_authenticated" on public.announcements
  for select to authenticated using (true);

create policy "announcements_insert_admin" on public.announcements
  for insert to authenticated
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

create policy "announcements_update_admin" on public.announcements
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

create policy "announcements_delete_admin" on public.announcements
  for delete to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

-- ---- announcement_reads: only your own read state --------------------------
create policy "announcement_reads_select_own" on public.announcement_reads
  for select to authenticated using (user_id = auth.uid());
create policy "announcement_reads_insert_own" on public.announcement_reads
  for insert to authenticated with check (user_id = auth.uid());
create policy "announcement_reads_delete_own" on public.announcement_reads
  for delete to authenticated using (user_id = auth.uid());
-- (No update policy: read state is created/deleted, never edited. read_at is
--  set once by default now() at insert.)

-- ============================================================================
-- OPTIONAL DEMO SEED — for a TEST USER ONLY
-- ============================================================================
-- No credentials are created here. First create a test user in Supabase
-- (Dashboard → Authentication → Add user, e.g. demo@campushub.app), then run
-- this block with that user's uuid substituted. Every row is scoped to that
-- one auth.users row, so RLS keeps it invisible to everyone else.

-- \set test_user '00000000-0000-0000-0000-000000000000'   -- ← replace

-- with admin as (
--   update public.profiles set is_admin = true where id = :'test_user'
-- )
-- insert into public.subjects (user_id, code, name, short_name, faculty, credits, color, attendance, legacy_id)
-- values
--   (:'test_user', 'CS301', 'Database Management Systems', 'DBMS', 'Dr. R. Iyer',   4, '#3e5c82', 92, 'cs301'),
--   (:'test_user', 'CS302', 'Computer Networks',           'CN',   'Prof. S. Bhatt', 3, '#4e7a6a', 88, 'cs302'),
--   (:'test_user', 'EC204', 'Digital Communication',       'DC',   'Dr. M. Fernandes', 3, '#7d5a6c', 90, 'ec204'),
--   (:'test_user', 'CS303', 'Operating Systems',           'OS',   'Dr. A. Kulkarni', 4, '#56707e', 85, 'cs303'),
--   (:'test_user', 'MA301', 'Discrete Mathematics',         'MA',   'Dr. K. Nair',   3, '#8a6d3b', 94, 'ma301');
--
-- -- Tasks / sessions / exams: port rows from buildSeedState() in src/data/seed.ts,
-- -- splitting each naive "YYYY-MM-DDTHH:mm" dueAt into due_date + due_time, and
-- -- resolving subject_id via the legacy_id column, e.g.:
-- insert into public.tasks (user_id, subject_id, title, kind, priority, status, due_date, due_time, notes)
-- select :'test_user', s.id, 'Submit DBMS Assignment 4 — ER modelling', 'assignment', 'high', 'in-progress',
--        current_date, '16:00', 'ER model + relational schema as one PDF on the course portal.'
-- from public.subjects s where s.user_id = :'test_user' and s.legacy_id = 'cs301';
--
-- insert into public.class_sessions (user_id, subject_id, day_of_week, start_time, end_time, room, kind)
-- select :'test_user', s.id, 1, '08:30', '09:45', 'EC-204', 'lecture'
-- from public.subjects s where s.user_id = :'test_user' and s.legacy_id = 'ec204';
--
-- insert into public.exams (user_id, subject_id, title, exam_date, exam_time, venue, syllabus_units, units_studied)
-- select :'test_user', s.id, 'Computer Networks — Mid-Semester Exam',
--        current_date + 5, '10:00', 'LH-3', 10, 7
-- from public.subjects s where s.user_id = :'test_user' and s.legacy_id = 'cs302';

-- Announcements are shared: seed them once as service_role (SQL editor runs as
-- postgres, which bypasses RLS). Per-user read state starts empty (all unread),
-- exactly like a fresh demo account.
-- insert into public.announcements (title, body, category, published_at) values
--   ('Mid-semester examination timetable published',
--    'The mid-semester examination schedule for all five subjects is now confirmed on the exam page.',
--    'exam', now() - interval '2 days');
