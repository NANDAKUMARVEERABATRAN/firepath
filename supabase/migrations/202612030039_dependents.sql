-- Children & dependents (optional). Off until the person turns it on (financial_profiles.plan_dependents).
-- Their goals (college, wedding, parents' health fund) are ordinary side goals in financial_goals, linked to the
-- dependent; they never change the FIRE number.

alter table public.financial_profiles add column if not exists plan_dependents boolean not null default false;

create table if not exists public.family_dependents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  relation text not null check (relation in ('child', 'parent', 'other')),
  birth_year integer check (birth_year between 1920 and 2100),
  created_at timestamptz not null default now()
);
create index if not exists family_dependents_user_idx on public.family_dependents(user_id, created_at);

alter table public.family_dependents enable row level security;
drop policy if exists "Users manage their own dependents" on public.family_dependents;
create policy "Users manage their own dependents" on public.family_dependents for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.family_dependents to authenticated;

-- Which child/parent a goal is for. Removing the dependent keeps the goal.
alter table public.financial_goals add column if not exists dependent_id uuid references public.family_dependents(id) on delete set null;
