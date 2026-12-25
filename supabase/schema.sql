-- VocaBridge Supabase Free-Tier Schema with Row Level Security (RLS)
-- Run in Supabase SQL Editor. Never expose service_role keys in the Android APK.

create extension if not exists "pgcrypto";

-- 1. User Communication Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  username text unique,
  avatar_url text,
  country_code text default '+91',
  phone_number text, -- Stored privately; never exposed in public queries
  phone_discoverable boolean default false,
  app_lang text default 'en' check (app_lang in ('en', 'te', 'hi')),
  caption_lang text default 'en' check (caption_lang in ('en', 'te', 'hi')),
  speech_lang text default 'en' check (speech_lang in ('en', 'te', 'hi')),
  comm_preference text default 'text-first' check (comm_preference in ('text-first', 'speech-first', 'combined')),
  large_text boolean default false,
  updated_at timestamptz default now()
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- 2. Contact Relationships
create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  contact_user_id uuid references auth.users(id) on delete set null,
  contact_name text not null,
  contact_handle text not null, -- username or session code
  blocked boolean default false,
  created_at timestamptz default now()
);

alter table public.contacts enable row level security;

create policy "Users manage their own contacts"
  on public.contacts for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- 3. Active Temporary Call Sessions (maps authenticated users -> random PeerJS IDs)
create table if not exists public.call_sessions (
  id uuid primary key default gen_random_uuid(),
  host_user_id uuid not null references auth.users(id) on delete cascade,
  callee_user_id uuid references auth.users(id) on delete set null,
  peer_id text not null,
  session_token text not null,
  status text default 'ringing' check (status in ('ringing', 'active', 'ended')),
  expires_at timestamptz not null default (now() + interval '30 minutes'),
  created_at timestamptz default now()
);

alter table public.call_sessions enable row level security;

create policy "Participants can read their call sessions"
  on public.call_sessions for select
  using (auth.uid() = host_user_id or auth.uid() = callee_user_id);

create policy "Hosts can create call sessions"
  on public.call_sessions for insert
  with check (auth.uid() = host_user_id);

create policy "Participants can update their call sessions"
  on public.call_sessions for update
  using (auth.uid() = host_user_id or auth.uid() = callee_user_id);

-- 4. Secure Contact Discovery RPC (never leaks phone numbers publicly)
create or replace function public.find_vocabridge_user(search_query text)
returns table (
  user_id uuid,
  display_name text,
  username text,
  comm_preference text
)
language sql
security definer
as $$
  select id, display_name, username, comm_preference
  from public.profiles
  where (
    lower(username) = lower(trim(search_query))
    or (phone_discoverable = true and phone_number = regexp_replace(search_query, '\D', '', 'g'))
  )
  limit 5;
$$;

-- 5. Device Push Tokens for FCM Wake-Up Calling (WhatsApp-like closed-app ringing)
create table if not exists public.device_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  fcm_token text not null unique,
  platform text not null default 'android' check (platform in ('android', 'web')),
  updated_at timestamptz not null default now()
);

create index if not exists device_push_tokens_user_id_idx
  on public.device_push_tokens (user_id);

alter table public.device_push_tokens enable row level security;

create policy "Users can view their own push tokens"
  on public.device_push_tokens for select
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own push tokens"
  on public.device_push_tokens for insert
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own push tokens"
  on public.device_push_tokens for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own push tokens"
  on public.device_push_tokens for delete
  using ((select auth.uid()) = user_id);
