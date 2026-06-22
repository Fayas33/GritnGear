-- =========================================================
-- NUTRIFIT PRO — SUPABASE DATABASE SCHEMA
-- Run these in your Supabase SQL Editor (Dashboard → SQL Editor)
-- =========================================================

-- Enable Row Level Security on all tables
-- (run each block separately if needed)

-- ── 1. USER PROFILES ─────────────────────────────────────
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  full_name text,
  email text,
  avatar_url text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view their own profile"
  on public.profiles;

create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can update their own profile"
  on public.profiles;

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, new.raw_user_meta_data->>'full_name', new.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();


-- ── 2. BMI RECORDS ───────────────────────────────────────
create table if not exists public.bmi_records (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  bmi numeric(5,2) not null,
  weight numeric(5,1) not null,
  height numeric(5,1) not null,
  age integer,
  sex text,
  category text,
  goal text,
  bmr numeric(7,1),
  tdee numeric(7,1),
  target_calories integer,
  created_at timestamptz default now()
);

alter table public.bmi_records enable row level security;

drop policy if exists "Users can manage their own BMI records"
  on public.bmi_records;

create policy "Users can manage their own BMI records"
  on public.bmi_records for all
  using (auth.uid() = user_id);


-- ── 3. FITNESS LOGS (workouts + meals + water) ───────────
create table if not exists public.fitness_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  type text not null check (type in ('meal', 'workout', 'water', 'weight')),
  title text not null,
  details text,
  calories integer default 0,
  protein numeric(6,1) default 0,
  log_date date default current_date,
  created_at timestamptz default now()
);

alter table public.fitness_logs enable row level security;

drop policy if exists "Users can manage their own fitness logs"
  on public.fitness_logs;

create policy "Users can manage their own fitness logs"
  on public.fitness_logs for all
  using (auth.uid() = user_id);

-- Index for fast date queries
create index if not exists idx_fitness_logs_user_date
  on public.fitness_logs (user_id, log_date desc);


-- ── 4. WEIGHT HISTORY ────────────────────────────────────
create table if not exists public.weight_history (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  weight numeric(5,1) not null,
  log_date date default current_date,
  created_at timestamptz default now()
);

alter table public.weight_history enable row level security;

drop policy if exists "Users can manage their own weight history"
  on public.weight_history;

create policy "Users can manage their own weight history"
  on public.weight_history for all
  using (auth.uid() = user_id);


-- ── 5. FOOD SCANS ────────────────────────────────────────
create table if not exists public.food_scans (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  food_name text not null,
  serving text,
  calories integer,
  protein numeric(6,1),
  carbs numeric(6,1),
  fat numeric(6,1),
  fiber numeric(6,1),
  health_score integer,
  notes text,
  created_at timestamptz default now()
);

alter table public.food_scans enable row level security;

drop policy if exists "Users can manage their own food scans"
  on public.food_scans;

create policy "Users can manage their own food scans"
  on public.food_scans for all
  using (auth.uid() = user_id);


-- ── 6. PAYMENTS ──────────────────────────────────────────
create table if not exists public.payments (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  plan text not null check (plan in ('pro', 'elite')),
  amount_paise integer not null,
  razorpay_payment_id text,
  razorpay_order_id text,
  status text default 'success',
  created_at timestamptz default now()
);

alter table public.payments enable row level security;

drop policy if exists "Users can view their own payments"
  on public.payments;

create policy "Users can view their own payments"
  on public.payments for select
  using (auth.uid() = user_id);

drop policy if exists "Service role can insert payments"
  on public.payments;

create policy "Service role can insert payments"
  on public.payments for insert
  with check (auth.uid() = user_id);


-- ── 7. SUBSCRIPTIONS ─────────────────────────────────────
create table if not exists public.subscriptions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade unique not null,
  plan text not null check (plan in ('free', 'pro', 'elite')),
  status text default 'active',
  started_at timestamptz default now(),
  expires_at timestamptz,
  updated_at timestamptz default now()
);

alter table public.subscriptions enable row level security;

drop policy if exists "Users can view their own subscription"
  on public.subscriptions;

create policy "Users can view their own subscription"
  on public.subscriptions for select
  using (auth.uid() = user_id);


-- ── 8. LOGIN LOGS ────────────────────────────────────────
create table if not exists public.login_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  login_at timestamptz default now(),
  ip_address inet,
  user_agent text
);

alter table public.login_logs enable row level security;

drop policy if exists "Users can view their own login logs"
  on public.login_logs;

create policy "Users can view their own login logs"
  on public.login_logs for select
  using (auth.uid() = user_id);

drop policy if exists "System can insert login logs"
  on public.login_logs;

create policy "System can insert login logs"
  on public.login_logs for insert
  with check (auth.uid() = user_id);


-- ── HELPFUL QUERIES ───────────────────────────────────────

-- Daily calorie summary for a user
-- select
--   log_date,
--   sum(calories) as total_calories,
--   sum(protein) as total_protein,
--   count(*) filter (where type = 'meal') as meal_count,
--   count(*) filter (where type = 'workout') as workout_count
-- from fitness_logs
-- where user_id = auth.uid()
-- group by log_date
-- order by log_date desc;

-- Get latest BMI
-- select * from bmi_records
-- where user_id = auth.uid()
-- order by created_at desc limit 1;

-- Weight trend (last 30 days)
-- select log_date, weight
-- from weight_history
-- where user_id = auth.uid()
--   and log_date >= current_date - interval '30 days'
-- order by log_date asc;
