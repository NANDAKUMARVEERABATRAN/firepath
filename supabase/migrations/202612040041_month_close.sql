-- "Close the month": remembers that a month's EPF / NPS / investing was added to portfolio balances (lib/monthClose.ts),
-- so the same money is never added twice, even from another device. {"at": ISO time, "skipped"?: true, "epf", "nps", "invested"}.
-- Safe to run more than once. Until it's run, the app remembers on the device only.
alter table public.monthly_checkins add column if not exists portfolio_applied jsonb;
