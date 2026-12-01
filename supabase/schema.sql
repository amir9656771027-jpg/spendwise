-- SpendWise database setup for Supabase.
-- Safe to run repeatedly for the policies, columns, indexes and trigger below.

create table if not exists public.user_finance_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null check (plan in ('monthly', 'yearly')),
  status text not null default 'pending',
  razorpay_subscription_id text,
  razorpay_order_id text,
  razorpay_payment_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  created_at timestamptz not null default now()
);

-- Additive migrations for projects that already created the original table.
alter table public.subscriptions add column if not exists razorpay_order_id text;
alter table public.subscriptions add column if not exists razorpay_payment_id text;
alter table public.subscriptions add column if not exists current_period_start timestamptz;
alter table public.subscriptions add column if not exists current_period_end timestamptz;

create unique index if not exists subscriptions_razorpay_payment_id_uidx
  on public.subscriptions (razorpay_payment_id)
  where razorpay_payment_id is not null;

create index if not exists subscriptions_user_status_idx
  on public.subscriptions (user_id, status, current_period_end desc);

alter table public.user_finance_data enable row level security;
alter table public.profiles enable row level security;
alter table public.subscriptions enable row level security;

-- Recreate policies so this script can safely be run again.
drop policy if exists "Users can read own finance data" on public.user_finance_data;
drop policy if exists "Users can insert own finance data" on public.user_finance_data;
drop policy if exists "Users can update own finance data" on public.user_finance_data;
drop policy if exists "Users can read own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can read own subscription" on public.subscriptions;

create policy "Users can read own finance data"
  on public.user_finance_data for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own finance data"
  on public.user_finance_data for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own finance data"
  on public.user_finance_data for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can read own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can update own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can read own subscription"
  on public.subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);

-- Create a profile row whenever Supabase Auth creates a user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Optimistic-lock cloud sync. A stale device receives SYNC_CONFLICT instead
-- of silently overwriting a newer backup.
drop function if exists public.sync_user_finance_data(jsonb, timestamptz);
create function public.sync_user_finance_data(
  p_data jsonb,
  p_expected_updated_at timestamptz
)
returns table (updated_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_current_updated_at timestamptz;
  v_new_updated_at timestamptz;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Unauthorized';
  end if;

  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'Invalid finance data';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text, 0)
  );

  select finance.updated_at
    into v_current_updated_at
    from public.user_finance_data as finance
    where finance.user_id = v_user_id;

  if v_current_updated_at is distinct from p_expected_updated_at then
    raise exception 'SYNC_CONFLICT' using errcode = '40001';
  end if;

  v_new_updated_at := pg_catalog.clock_timestamp();

  insert into public.user_finance_data (user_id, data, updated_at)
  values (v_user_id, p_data, v_new_updated_at)
  on conflict (user_id) do update
    set data = excluded.data,
        updated_at = excluded.updated_at;

  return query select v_new_updated_at;
end;
$$;

revoke all on function public.sync_user_finance_data(jsonb, timestamptz) from public, anon;
grant execute on function public.sync_user_finance_data(jsonb, timestamptz) to authenticated;
