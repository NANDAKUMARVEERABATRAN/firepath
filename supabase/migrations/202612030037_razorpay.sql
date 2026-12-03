-- Razorpay subscriptions. The server (service-role key) copies each Razorpay subscription's state into
-- public.subscriptions (lib/razorpay.ts syncSubscription). Browser-callable functions may no longer change a row
-- that is linked to Razorpay: cancelling those goes through /api/subscribe/cancel so Razorpay stops charging too.

alter table public.subscriptions
  add column if not exists provider_plan text check (provider_plan in ('monthly', 'yearly', 'founding')),
  add column if not exists provider_status text check (char_length(provider_status) <= 20);
create unique index if not exists subscriptions_provider_ref_idx on public.subscriptions(provider_ref) where provider_ref is not null;

-- Every webhook received (audit trail + replay protection). Only the server can read or write it.
create table if not exists public.payment_events (
  id text primary key,                 -- X-Razorpay-Event-Id
  event text not null,
  subscription_id text,
  user_id uuid references auth.users(id) on delete set null,
  received_at timestamptz not null default now()
);
alter table public.payment_events enable row level security;
revoke all on public.payment_events from anon, authenticated;

-- Trials (no provider) can still be cancelled/resumed/paused from the browser; Razorpay-linked rows cannot.
create or replace function public.cancel_subscription(reason text default null)
returns public.subscriptions language plpgsql security definer set search_path = public as $$
declare result public.subscriptions;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  update public.subscriptions
     set status = 'cancelled', cancel_reason = left(coalesce(reason, ''), 500), cancelled_at = now(), updated_at = now()
   where user_id = auth.uid() and status = 'active' and provider is null;
  select * into result from public.subscriptions where user_id = auth.uid();
  return result;
end;
$$;

create or replace function public.resume_subscription()
returns public.subscriptions language plpgsql security definer set search_path = public as $$
declare result public.subscriptions;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  update public.subscriptions
     set status = 'active', cancelled_at = null, updated_at = now()
   where user_id = auth.uid() and status = 'cancelled' and current_period_end > now() and provider is null;
  select * into result from public.subscriptions where user_id = auth.uid();
  return result;
end;
$$;

create or replace function public.pause_subscription(months integer)
returns public.subscriptions language plpgsql security definer set search_path = public as $$
declare result public.subscriptions; m integer := least(greatest(coalesce(months, 1), 1), 3);
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  update public.subscriptions
     set status = 'paused', paused_until = now() + make_interval(months => m),
         current_period_end = current_period_end + make_interval(months => m), updated_at = now()
   where user_id = auth.uid() and status = 'active' and plan in ('monthly', 'yearly') and provider is null;
  select * into result from public.subscriptions where user_id = auth.uid();
  return result;
end;
$$;

-- Referral +990 points when a referred friend first pays (called by the server after a successful sync).
create or replace function public.award_referral_paid(friend uuid)
returns void language sql security definer set search_path = public as $$
  insert into public.reward_points (user_id, points, reason, referred_id)
  select referrer_id, 990, 'referral_paid', referred_id from public.referrals where referred_id = friend
  on conflict do nothing;
$$;
revoke all on function public.award_referral_paid(uuid) from public, anon, authenticated;
grant execute on function public.award_referral_paid(uuid) to service_role;
