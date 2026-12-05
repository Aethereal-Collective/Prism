-- Prism All-in-One Portfolio Tracker - Supabase Schema & RLS Policies
-- Run this in your Supabase SQL Editor

create extension if not exists pgcrypto;

-- 1. User Profiles (linked to Supabase Auth)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  email text,
  plan text not null default 'free',
  active_wallet text default '',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Public can view username for share links"
  on public.profiles for select
  using (true);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- 2. Saved Multiple Wallet Addresses per User
create table if not exists public.saved_wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null default 'Wallet',
  address text not null,
  chain_type text not null default 'EVM',
  created_at timestamptz not null default now(),
  unique(user_id, address)
);

alter table public.saved_wallets enable row level security;

create policy "Users can view own saved wallets"
  on public.saved_wallets for select
  using (auth.uid() = user_id);

create policy "Users can insert own saved wallets"
  on public.saved_wallets for insert
  with check (auth.uid() = user_id);

create policy "Users can update own saved wallets"
  on public.saved_wallets for update
  using (auth.uid() = user_id);

create policy "Users can delete own saved wallets"
  on public.saved_wallets for delete
  using (auth.uid() = user_id);

-- 3. Manual Holdings
create table if not exists public.holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null,
  name text not null,
  amount numeric not null default 0,
  buy_price numeric not null default 0,
  created_at timestamptz not null default now()
);

alter table public.holdings enable row level security;

create policy "Users manage own holdings"
  on public.holdings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Price & Risk Alerts
create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null,
  condition text not null default 'above',
  target_price numeric not null default 0,
  channel text not null default 'in_app',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.alerts enable row level security;

create policy "Users manage own alerts"
  on public.alerts for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
