-- Run only in a NEW dedicated DULEARN Supabase project.
create extension if not exists pgcrypto;
create table if not exists public.dulearn_orders(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,plan text not null check(plan in('monthly','yearly')),razorpay_order_id text not null unique,amount_paise integer not null check(amount_paise in(9900,49900)),currency text not null default 'INR' check(currency='INR'),status text not null default 'created' check(status in('created','paid','failed')),created_at timestamptz not null default now());
create table if not exists public.dulearn_payments(id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,plan text not null check(plan in('monthly','yearly')),razorpay_order_id text not null,razorpay_payment_id text not null unique,amount_paise integer not null check(amount_paise in(9900,49900)),currency text not null default 'INR' check(currency='INR'),status text not null check(status in('captured','refunded','failed')),created_at timestamptz not null default now());
create table if not exists public.dulearn_subscriptions(user_id uuid primary key references auth.users(id) on delete cascade,plan text not null check(plan in('monthly','yearly')),status text not null check(status in('active','cancelled','expired')),current_period_start timestamptz not null,current_period_end timestamptz not null,razorpay_order_id text not null,razorpay_payment_id text not null,updated_at timestamptz not null default now());
alter table public.dulearn_orders enable row level security;
alter table public.dulearn_payments enable row level security;
alter table public.dulearn_subscriptions enable row level security;
create policy "read own DULEARN orders" on public.dulearn_orders for select to authenticated using(auth.uid()=user_id);
create policy "read own DULEARN payments" on public.dulearn_payments for select to authenticated using(auth.uid()=user_id);
create policy "read own DULEARN subscription" on public.dulearn_subscriptions for select to authenticated using(auth.uid()=user_id);
revoke all on public.dulearn_orders,public.dulearn_payments,public.dulearn_subscriptions from anon,authenticated;
grant select on public.dulearn_orders,public.dulearn_payments,public.dulearn_subscriptions to authenticated;

-- Razorpay webhook delivery deduplication (server/service-role only).
create table if not exists public.dulearn_webhook_events(event_id text primary key, event_type text not null, received_at timestamptz not null default now());
alter table public.dulearn_webhook_events enable row level security;
revoke all on public.dulearn_webhook_events from anon,authenticated;
