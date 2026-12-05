-- "Donations & giving" as a spending category (limits and entries).
alter table public.monthly_budgets drop constraint if exists monthly_budgets_category_check;
alter table public.monthly_budgets add constraint monthly_budgets_category_check
  check (category in ('housing', 'utilities', 'groceries', 'dining', 'transport', 'healthcare', 'insurance', 'education', 'family', 'debt_repayment', 'personal', 'savings', 'donation', 'other'));

alter table public.budget_transactions drop constraint if exists budget_transactions_category_check;
alter table public.budget_transactions add constraint budget_transactions_category_check
  check (category in ('housing', 'utilities', 'groceries', 'dining', 'transport', 'healthcare', 'insurance', 'education', 'family', 'debt_repayment', 'personal', 'savings', 'donation', 'other'));

-- What matters to the person beyond FIRE (travel, giving, home, business…), asked once after sign-up.
alter table public.financial_profiles add column if not exists life_priorities text[] not null default '{}';
