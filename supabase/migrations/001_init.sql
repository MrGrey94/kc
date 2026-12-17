-- Run in Supabase SQL editor. Mirrors the local Dexie tables; all rows are owned by a user and protected by RLS.
do $$ declare t text; begin
 foreach t in array array['items','tx','recipes','plan','shopping','expenses'] loop
  execute format('create table if not exists public.%I (id uuid primary key, user_id uuid not null default auth.uid() references auth.users on delete cascade, data jsonb not null, updated_at timestamptz not null default now(), deleted boolean not null default false)',t);
  execute format('create index if not exists %I on public.%I(user_id,updated_at)',t||'_u',t);
  execute format('alter table public.%I enable row level security',t);
  execute format('create policy "%s own" on public.%I for all using (user_id=auth.uid()) with check (user_id=auth.uid())',t,t);
 end loop; end $$;
