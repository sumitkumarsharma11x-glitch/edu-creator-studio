-- DULEARN Billing: run in the dedicated DULEARN Supabase project.
-- Existing tables are retained; payment entitlement changes are now performed atomically.

create extension if not exists pgcrypto;

create table if not exists public.dulearn_orders(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null check(plan in('monthly','yearly')),
  razorpay_order_id text not null unique,
  amount_paise integer not null check(amount_paise in(9900,49900)),
  currency text not null default 'INR' check(currency='INR'),
  status text not null default 'created' check(status in('created','paid','failed')),
  created_at timestamptz not null default now()
);
create table if not exists public.dulearn_payments(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null check(plan in('monthly','yearly')),
  razorpay_order_id text not null,
  razorpay_payment_id text not null unique,
  amount_paise integer not null check(amount_paise in(9900,49900)),
  currency text not null default 'INR' check(currency='INR'),
  status text not null check(status in('captured','refunded','failed')),
  created_at timestamptz not null default now()
);
create table if not exists public.dulearn_subscriptions(
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null check(plan in('monthly','yearly')),
  status text not null check(status in('active','cancelled','expired')),
  current_period_start timestamptz not null,
  current_period_end timestamptz not null,
  razorpay_order_id text not null,
  razorpay_payment_id text not null,
  updated_at timestamptz not null default now()
);

alter table public.dulearn_orders enable row level security;
alter table public.dulearn_payments enable row level security;
alter table public.dulearn_subscriptions enable row level security;

do $$ begin
  create policy "read own DULEARN orders" on public.dulearn_orders for select to authenticated using(auth.uid()=user_id);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "read own DULEARN payments" on public.dulearn_payments for select to authenticated using(auth.uid()=user_id);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "read own DULEARN subscription" on public.dulearn_subscriptions for select to authenticated using(auth.uid()=user_id);
exception when duplicate_object then null; end $$;

revoke all on public.dulearn_orders,public.dulearn_payments,public.dulearn_subscriptions from anon,authenticated;
grant select on public.dulearn_orders,public.dulearn_payments,public.dulearn_subscriptions to authenticated;

create or replace function public.dulearn_rebuild_subscription(p_user_id uuid)
returns public.dulearn_subscriptions
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  payment_row record;
  period_start timestamptz;
  period_end timestamptz := null;
  last_start timestamptz := null;
  last_plan text := null;
  last_order text := null;
  last_payment text := null;
  result_row public.dulearn_subscriptions;
begin
  for payment_row in
    select plan, razorpay_order_id, razorpay_payment_id, created_at
    from public.dulearn_payments
    where user_id = p_user_id and status = 'captured'
    order by created_at, id
  loop
    period_start := greatest(coalesce(period_end, payment_row.created_at), payment_row.created_at);
    period_end := period_start + case payment_row.plan when 'yearly' then interval '365 days' else interval '30 days' end;
    last_start := period_start;
    last_plan := payment_row.plan;
    last_order := payment_row.razorpay_order_id;
    last_payment := payment_row.razorpay_payment_id;
  end loop;

  if last_payment is null then
    delete from public.dulearn_subscriptions where user_id = p_user_id;
    return null;
  end if;

  insert into public.dulearn_subscriptions
    (user_id, plan, status, current_period_start, current_period_end, razorpay_order_id, razorpay_payment_id, updated_at)
  values
    (p_user_id, last_plan, case when period_end > now() then 'active' else 'expired' end,
     last_start, period_end, last_order, last_payment, now())
  on conflict (user_id) do update set
    plan = excluded.plan,
    status = excluded.status,
    current_period_start = excluded.current_period_start,
    current_period_end = excluded.current_period_end,
    razorpay_order_id = excluded.razorpay_order_id,
    razorpay_payment_id = excluded.razorpay_payment_id,
    updated_at = now()
  returning * into result_row;

  return result_row;
end;
$$;

create or replace function public.dulearn_apply_captured_payment(
  p_user_id uuid,
  p_plan text,
  p_payment_id text,
  p_order_id text,
  p_amount_paise integer,
  p_currency text
)
returns public.dulearn_subscriptions
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  expected_amount integer;
  inserted_id uuid;
  existing public.dulearn_payments;
  result_row public.dulearn_subscriptions;
begin
  if p_plan not in ('monthly', 'yearly') or p_currency <> 'INR' then
    raise exception 'Invalid plan or currency';
  end if;
  expected_amount := case p_plan when 'monthly' then 9900 else 49900 end;
  if p_amount_paise <> expected_amount then raise exception 'Payment amount mismatch'; end if;

  -- Serialize all entitlement changes for one account, including webhook/verify races.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  if not exists (
    select 1 from public.dulearn_orders
    where user_id = p_user_id and razorpay_order_id = p_order_id
      and plan = p_plan and amount_paise = p_amount_paise and currency = p_currency
  ) then
    raise exception 'Matching DULEARN order not found';
  end if;

  insert into public.dulearn_payments
    (user_id, plan, razorpay_order_id, razorpay_payment_id, amount_paise, currency, status)
  values
    (p_user_id, p_plan, p_order_id, p_payment_id, p_amount_paise, p_currency, 'captured')
  on conflict (razorpay_payment_id) do nothing
  returning id into inserted_id;

  if inserted_id is null then
    select * into existing from public.dulearn_payments
    where razorpay_payment_id = p_payment_id;
    if existing.user_id <> p_user_id or existing.razorpay_order_id <> p_order_id then
      raise exception 'Payment already belongs to another order or user';
    end if;
  end if;

  update public.dulearn_orders set status = 'paid'
  where razorpay_order_id = p_order_id and user_id = p_user_id;

  select * into result_row from public.dulearn_rebuild_subscription(p_user_id);
  return result_row;
end;
$$;

create or replace function public.dulearn_mark_payment_refunded(p_payment_id text)
returns public.dulearn_subscriptions
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  target_user uuid;
  result_row public.dulearn_subscriptions;
begin
  select user_id into target_user from public.dulearn_payments
  where razorpay_payment_id = p_payment_id;
  if target_user is null then return null; end if;

  perform pg_advisory_xact_lock(hashtextextended(target_user::text, 0));

  update public.dulearn_payments set status = 'refunded'
  where razorpay_payment_id = p_payment_id and user_id = target_user;

  -- Recalculate entitlement from the remaining captured payments.
  select * into result_row from public.dulearn_rebuild_subscription(target_user);
  return result_row;
end;
$$;

revoke all on function public.dulearn_rebuild_subscription(uuid) from public, anon, authenticated;
revoke all on function public.dulearn_apply_captured_payment(uuid,text,text,text,integer,text) from public, anon, authenticated;
revoke all on function public.dulearn_mark_payment_refunded(text) from public, anon, authenticated;
grant execute on function public.dulearn_apply_captured_payment(uuid,text,text,text,integer,text) to service_role;
grant execute on function public.dulearn_mark_payment_refunded(text) to service_role;
