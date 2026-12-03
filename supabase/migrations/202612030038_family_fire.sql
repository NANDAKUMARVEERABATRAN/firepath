-- Family FIRE: up to 4 adults plan financial freedom together.
-- Members never read each other's raw data. Each member's app publishes a small summary (household_shares.data)
-- that only their family can read; members who share "progress only" never store amounts there.

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text check (char_length(name) <= 40),
  spending_mode text not null default 'family' check (spending_mode in ('family', 'separate')),
  invite_code text not null unique check (invite_code ~ '^[A-Z0-9]{8}$'),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.household_members (
  user_id uuid primary key references auth.users(id) on delete cascade, -- one family per person
  household_id uuid not null references public.households(id) on delete cascade,
  display_name text check (char_length(display_name) <= 40),
  share_amounts boolean not null default true,
  joined_at timestamptz not null default now()
);
create index if not exists household_members_household_idx on public.household_members(household_id);

create table if not exists public.household_shares (
  user_id uuid primary key references auth.users(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 8000),
  updated_at timestamptz not null default now()
);
create index if not exists household_shares_household_idx on public.household_shares(household_id);

-- Used by the policies below (security definer avoids policies that query their own table).
create or replace function public.my_household_id()
returns uuid language sql stable security definer set search_path = public as $$
  select household_id from public.household_members where user_id = auth.uid();
$$;
revoke all on function public.my_household_id() from public, anon;
grant execute on function public.my_household_id() to authenticated;

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_shares enable row level security;

drop policy if exists "Members read their household" on public.households;
create policy "Members read their household" on public.households for select to authenticated using (id = (select public.my_household_id()));
grant select on public.households to authenticated;

drop policy if exists "Members read their family" on public.household_members;
create policy "Members read their family" on public.household_members for select to authenticated using (household_id = (select public.my_household_id()));
drop policy if exists "Members edit their own name and sharing" on public.household_members;
create policy "Members edit their own name and sharing" on public.household_members for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id and household_id = (select public.my_household_id()));
grant select on public.household_members to authenticated;
grant update (display_name, share_amounts) on public.household_members to authenticated;

drop policy if exists "Family reads shares" on public.household_shares;
create policy "Family reads shares" on public.household_shares for select to authenticated using (household_id = (select public.my_household_id()));
drop policy if exists "Members write their own share" on public.household_shares;
create policy "Members write their own share" on public.household_shares for insert to authenticated
  with check ((select auth.uid()) = user_id and household_id = (select public.my_household_id()));
drop policy if exists "Members update their own share" on public.household_shares;
create policy "Members update their own share" on public.household_shares for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id and household_id = (select public.my_household_id()));
drop policy if exists "Members delete their own share" on public.household_shares;
create policy "Members delete their own share" on public.household_shares for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.household_shares to authenticated;

create or replace function public.new_household_code()
returns text language plpgsql volatile set search_path = public as $$
declare alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; result text;
begin
  loop
    result := '';
    for i in 1..8 loop result := result || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1); end loop;
    exit when not exists (select 1 from public.households where invite_code = result);
  end loop;
  return result;
end;
$$;
revoke all on function public.new_household_code() from public, anon, authenticated;

-- Start a family (or return the one I'm already in).
create or replace function public.create_household(my_name text default null)
returns public.households language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); hid uuid; result public.households;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  select household_id into hid from public.household_members where user_id = uid;
  if hid is null then
    insert into public.households (invite_code, created_by) values (public.new_household_code(), uid) returning id into hid;
    insert into public.household_members (user_id, household_id, display_name) values (uid, hid, left(nullif(trim(my_name), ''), 40));
  end if;
  select * into result from public.households where id = hid;
  return result;
end;
$$;

-- Join with a family code. Returns ok | unknown_code | full | in_other_family | already_member.
create or replace function public.join_household(code text, my_name text default null)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); hid uuid; mine uuid; members integer;
begin
  if uid is null then return 'not_signed_in'; end if;
  select id into hid from public.households where invite_code = upper(trim(code));
  if hid is null then return 'unknown_code'; end if;
  select household_id into mine from public.household_members where user_id = uid;
  if mine = hid then return 'already_member'; end if;
  if mine is not null then return 'in_other_family'; end if;
  perform pg_advisory_xact_lock(hashtext('household:' || hid::text));
  select count(*) into members from public.household_members where household_id = hid;
  if members >= 4 then return 'full'; end if;
  insert into public.household_members (user_id, household_id, display_name) values (uid, hid, left(nullif(trim(my_name), ''), 40));
  return 'ok';
end;
$$;

-- Leave my family: my share is removed; an empty family is deleted.
create or replace function public.leave_household()
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); hid uuid;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  select household_id into hid from public.household_members where user_id = uid;
  if hid is null then return; end if;
  delete from public.household_shares where user_id = uid;
  delete from public.household_members where user_id = uid;
  delete from public.households h where h.id = hid and not exists (select 1 from public.household_members m where m.household_id = hid);
end;
$$;

-- Any member can change how spending is combined, rename the family, or get a fresh invite code.
create or replace function public.update_household(mode text default null, new_name text default null, new_code boolean default false)
returns public.households language plpgsql security definer set search_path = public as $$
declare hid uuid := public.my_household_id(); result public.households;
begin
  if hid is null then raise exception 'You are not in a family yet'; end if;
  update public.households set
    spending_mode = case when mode in ('family', 'separate') then mode else spending_mode end,
    name = case when new_name is not null then left(nullif(trim(new_name), ''), 40) else name end,
    invite_code = case when new_code then public.new_household_code() else invite_code end
  where id = hid;
  select * into result from public.households where id = hid;
  return result;
end;
$$;

revoke all on function public.create_household(text) from public, anon;
revoke all on function public.join_household(text, text) from public, anon;
revoke all on function public.leave_household() from public, anon;
revoke all on function public.update_household(text, text, boolean) from public, anon;
grant execute on function public.create_household(text) to authenticated;
grant execute on function public.join_household(text, text) to authenticated;
grant execute on function public.leave_household() to authenticated;
grant execute on function public.update_household(text, text, boolean) to authenticated;
