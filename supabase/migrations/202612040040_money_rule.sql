-- "My money rule": the one book principle a person chooses to live by (lib/moneyRule.ts).
-- Safe to run more than once. Until it's run, the app keeps the choice on the device.
alter table public.financial_profiles add column if not exists money_rule text;
alter table public.financial_profiles add column if not exists money_rule_since date;
alter table public.financial_profiles drop constraint if exists financial_profiles_money_rule_check;
alter table public.financial_profiles add constraint financial_profiles_money_rule_check
  check (money_rule is null or money_rule in ('pay-first', 'tenth', 'below-means', 'enough', 'grow-sip', 'need-less'));
