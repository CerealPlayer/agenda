-- Personal Diary & Agenda PWA — Initial Schema
-- Normalized 5-table model with civil DATE/TIME columns, strict per-user RLS,
-- ON DELETE SET NULL stream links, and atomic idea-to-handoff promotion RPC.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Shared trigger function for updated_at timestamps
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. streams (Unified Projects & Life Activities)
-- ---------------------------------------------------------------------------
create table if not exists public.streams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  kind text not null check (kind in ('project', 'activity')),
  color text not null default '#4F46E5',
  status text not null default 'active' check (status in ('active', 'paused', 'archived')),
  description text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_streams_user_status_kind
  on public.streams (user_id, status, kind, sort_order);

drop trigger if exists trg_streams_updated_at on public.streams;
create trigger trg_streams_updated_at
  before update on public.streams
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. handoff_items (Gap-Proof Pending Pickup Queue)
-- ---------------------------------------------------------------------------
create table if not exists public.handoff_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  stream_id uuid references public.streams(id) on delete set null,
  content text not null check (length(btrim(content)) > 0),
  status text not null default 'open' check (status in ('open', 'done', 'dismissed')),
  origin_date date not null,
  resolved_at timestamptz,
  resolved_date date,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_handoff_resolved_consistency check (
    (status = 'open' and resolved_at is null and resolved_date is null)
    or (status = 'done' and resolved_at is not null and resolved_date is not null)
    or (status = 'dismissed')
  )
);

create index if not exists idx_handoff_items_user_status_sort
  on public.handoff_items (user_id, status, sort_order, created_at);

create index if not exists idx_handoff_items_user_resolved_date
  on public.handoff_items (user_id, resolved_date);

create index if not exists idx_handoff_items_user_stream
  on public.handoff_items (user_id, stream_id);

drop trigger if exists trg_handoff_items_updated_at on public.handoff_items;
create trigger trg_handoff_items_updated_at
  before update on public.handoff_items
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. ideas (Mid-Day Quick Capture & General/Stream Inbox)
-- ---------------------------------------------------------------------------
create table if not exists public.ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  stream_id uuid references public.streams(id) on delete set null,
  content text not null check (length(btrim(content)) > 0),
  status text not null default 'inbox' check (status in ('inbox', 'promoted', 'archived')),
  promoted_handoff_id uuid references public.handoff_items(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ideas_user_status_created
  on public.ideas (user_id, status, created_at desc);

create index if not exists idx_ideas_user_stream
  on public.ideas (user_id, stream_id);

drop trigger if exists trg_ideas_updated_at on public.ideas;
create trigger trg_ideas_updated_at
  before update on public.ideas
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. diary_entries (Daily Activity & Wrap-Up Logs)
-- ---------------------------------------------------------------------------
create table if not exists public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  stream_id uuid references public.streams(id) on delete set null,
  entry_date date not null,
  content text not null check (length(btrim(content)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_diary_entries_user_date_created
  on public.diary_entries (user_id, entry_date, created_at);

create index if not exists idx_diary_entries_user_stream
  on public.diary_entries (user_id, stream_id);

drop trigger if exists trg_diary_entries_updated_at on public.diary_entries;
create trigger trg_diary_entries_updated_at
  before update on public.diary_entries
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. calendar_events (One-Off Future Events with Civil Dates/Times)
-- ---------------------------------------------------------------------------
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  stream_id uuid references public.streams(id) on delete set null,
  title text not null check (length(btrim(title)) > 0),
  notes text,
  event_date date not null,
  all_day boolean not null default true,
  start_time time,
  end_time time,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_calendar_events_times check (
    (all_day = true and start_time is null and end_time is null)
    or (
      all_day = false
      and start_time is not null
      and (end_time is null or end_time >= start_time)
    )
  )
);

create index if not exists idx_calendar_events_user_date_sort
  on public.calendar_events (user_id, event_date, all_day desc, start_time);

create index if not exists idx_calendar_events_user_stream
  on public.calendar_events (user_id, stream_id);

drop trigger if exists trg_calendar_events_updated_at on public.calendar_events;
create trigger trg_calendar_events_updated_at
  before update on public.calendar_events
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security (strict per-user isolation on all 5 tables)
-- ---------------------------------------------------------------------------
alter table public.streams enable row level security;
alter table public.handoff_items enable row level security;
alter table public.ideas enable row level security;
alter table public.diary_entries enable row level security;
alter table public.calendar_events enable row level security;

-- streams policies
drop policy if exists streams_select_own on public.streams;
create policy streams_select_own on public.streams
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists streams_insert_own on public.streams;
create policy streams_insert_own on public.streams
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists streams_update_own on public.streams;
create policy streams_update_own on public.streams
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists streams_delete_own on public.streams;
create policy streams_delete_own on public.streams
  for delete to authenticated using (auth.uid() = user_id);

-- handoff_items policies
drop policy if exists handoff_items_select_own on public.handoff_items;
create policy handoff_items_select_own on public.handoff_items
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists handoff_items_insert_own on public.handoff_items;
create policy handoff_items_insert_own on public.handoff_items
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists handoff_items_update_own on public.handoff_items;
create policy handoff_items_update_own on public.handoff_items
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists handoff_items_delete_own on public.handoff_items;
create policy handoff_items_delete_own on public.handoff_items
  for delete to authenticated using (auth.uid() = user_id);

-- ideas policies
drop policy if exists ideas_select_own on public.ideas;
create policy ideas_select_own on public.ideas
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists ideas_insert_own on public.ideas;
create policy ideas_insert_own on public.ideas
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists ideas_update_own on public.ideas;
create policy ideas_update_own on public.ideas
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists ideas_delete_own on public.ideas;
create policy ideas_delete_own on public.ideas
  for delete to authenticated using (auth.uid() = user_id);

-- diary_entries policies
drop policy if exists diary_entries_select_own on public.diary_entries;
create policy diary_entries_select_own on public.diary_entries
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists diary_entries_insert_own on public.diary_entries;
create policy diary_entries_insert_own on public.diary_entries
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists diary_entries_update_own on public.diary_entries;
create policy diary_entries_update_own on public.diary_entries
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists diary_entries_delete_own on public.diary_entries;
create policy diary_entries_delete_own on public.diary_entries
  for delete to authenticated using (auth.uid() = user_id);

-- calendar_events policies
drop policy if exists calendar_events_select_own on public.calendar_events;
create policy calendar_events_select_own on public.calendar_events
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists calendar_events_insert_own on public.calendar_events;
create policy calendar_events_insert_own on public.calendar_events
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists calendar_events_update_own on public.calendar_events;
create policy calendar_events_update_own on public.calendar_events
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists calendar_events_delete_own on public.calendar_events;
create policy calendar_events_delete_own on public.calendar_events
  for delete to authenticated using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Atomic Idea -> Pending Handoff promotion RPC (SECURITY INVOKER)
-- ---------------------------------------------------------------------------
create or replace function public.promote_idea_to_handoff(
  p_idea_id uuid,
  p_origin_date date
)
returns public.handoff_items
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_idea public.ideas;
  v_next_sort integer;
  v_handoff public.handoff_items;
begin
  select *
  into v_idea
  from public.ideas
  where id = p_idea_id
    and user_id = auth.uid()
  for update;

  if not found then
    raise exception 'Idea not found or access denied' using errcode = 'P0002';
  end if;

  if v_idea.status <> 'inbox' then
    raise exception 'Only inbox ideas can be promoted (current status: %)', v_idea.status
      using errcode = 'P0001';
  end if;

  select coalesce(max(sort_order) + 1, 0)
  into v_next_sort
  from public.handoff_items
  where user_id = auth.uid()
    and status = 'open';

  insert into public.handoff_items (
    user_id,
    stream_id,
    content,
    status,
    origin_date,
    sort_order
  )
  values (
    auth.uid(),
    v_idea.stream_id,
    v_idea.content,
    'open',
    p_origin_date,
    v_next_sort
  )
  returning * into v_handoff;

  update public.ideas
  set status = 'promoted',
      promoted_handoff_id = v_handoff.id
  where id = v_idea.id;

  return v_handoff;
end;
$$;

revoke all on function public.promote_idea_to_handoff(uuid, date) from public;
grant execute on function public.promote_idea_to_handoff(uuid, date) to authenticated;
