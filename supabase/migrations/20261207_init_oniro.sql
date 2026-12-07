-- ONIRO Supabase PostgreSQL Schema & Row-Level Security Policies
-- Run this migration in Supabase SQL Editor or via `supabase db push`.

create extension if not exists pgcrypto;

-- 1. Shared Nigerian Word Bank (publicly readable, admin-managed via Edge Function)
create table if not exists public.words (
  id text primary key,
  word text not null,
  category text not null,
  hint text not null,
  related_word text not null,
  alternative_spellings jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_words_category on public.words (category);
create index if not exists idx_words_active on public.words (is_active);

-- 2. Public Sanitized Room State (NEVER holds secret words, oniroIds, or playerTokens)
create table if not exists public.rooms (
  room_code text primary key,
  room_name text not null,
  visibility text not null check (visibility in ('private', 'public')),
  host_id text not null,
  phase text not null,
  round_number integer not null default 0,
  public_state jsonb not null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_rooms_public_lobby
  on public.rooms (visibility, phase, updated_at desc);

-- 3. Server-Only Room Secrets (ZERO client access — Edge Function service_role only)
create table if not exists public.room_secrets (
  room_code text primary key references public.rooms(room_code) on delete cascade,
  secret_state jsonb not null,
  updated_at timestamptz not null default now()
);

-- 4. Private Per-Player Secret Cards (ZERO direct client access — retrieved per-player via Edge Function)
create table if not exists public.player_cards (
  room_code text not null references public.rooms(room_code) on delete cascade,
  player_id text not null,
  round_number integer not null,
  card jsonb,
  created_at timestamptz not null default now(),
  primary key (room_code, player_id, round_number)
);

-- 5. Live Room Chat & System Announcements (Realtime-enabled)
create table if not exists public.room_messages (
  id text primary key,
  room_code text not null references public.rooms(room_code) on delete cascade,
  sender_id text not null,
  sender_name text not null,
  text text not null,
  is_system boolean not null default false,
  created_at bigint not null
);

create index if not exists idx_room_messages_room_time
  on public.room_messages (room_code, created_at desc);

-- 6. Cloud Global Leaderboard (synced after online rounds)
create table if not exists public.leaderboard_entries (
  player_key text primary key,
  display_name text not null,
  avatar_id text not null default 'default',
  points integer not null default 0,
  wins integer not null default 0,
  games_played integer not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_leaderboard_points
  on public.leaderboard_entries (points desc, wins desc);

-- 7. Server-Only Admin Sessions (ZERO client access)
create table if not exists public.admin_sessions (
  token text primary key,
  expires_at timestamptz not null
);

-- Enable Row-Level Security on all tables
alter table public.words enable row level security;
alter table public.rooms enable row level security;
alter table public.room_secrets enable row level security;
alter table public.player_cards enable row level security;
alter table public.room_messages enable row level security;
alter table public.leaderboard_entries enable row level security;
alter table public.admin_sessions enable row level security;

-- Public read-only policies for safe tables (writes are strictly performed by Edge Functions)
drop policy if exists "Public read words" on public.words;
create policy "Public read words"
  on public.words for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read sanitized rooms" on public.rooms;
create policy "Public read sanitized rooms"
  on public.rooms for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read room messages" on public.room_messages;
create policy "Public read room messages"
  on public.room_messages for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read leaderboard" on public.leaderboard_entries;
create policy "Public read leaderboard"
  on public.leaderboard_entries for select
  to anon, authenticated
  using (true);

-- Explicit table & schema privileges (required when default ACLs do not auto-grant on public)
grant usage on schema public to anon, authenticated, service_role;
grant select on public.words, public.rooms, public.room_messages, public.leaderboard_entries to anon, authenticated;
grant all on public.words, public.rooms, public.room_secrets, public.player_cards, public.room_messages, public.leaderboard_entries, public.admin_sessions to service_role;

-- Enable Supabase Realtime for rooms and room_messages
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rooms'
  ) then
    alter publication supabase_realtime add table public.rooms;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'room_messages'
  ) then
    alter publication supabase_realtime add table public.room_messages;
  end if;
end $$;
