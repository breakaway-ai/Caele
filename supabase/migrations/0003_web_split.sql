-- Cáele web: Splitwise-style groups and per-pair CoDi settle-up.
--
-- DESTRUCTIVE. Existing rows are test data. This migration:
--   * drops WhatsApp tables (bot_messages, bot_drafts)
--   * drops the group-wide resolution flow: approvals, settlements and transfers
--     (including columns added by 0002: approvals.notify_status, approvals.notify_error,
--     transfers.notify_error)
--   * drops and recreates groups, members, expenses, shares and activity
--     so a person can belong to many groups, an expense can have several payers,
--     and a placeholder can be claimed by email or phone
-- Profiles are kept. Email is backfilled from auth.users. phone10 becomes optional
-- because login is now email + password; the phone stays for the CoDi push.
-- Do not re-run this after real groups exist: it drops them.

-- The old policies (and, on a second run, the new ones) call private.my_group_ids()
-- and private.my_person_id(). Those functions also read the member tables, so the
-- only order that works without CASCADE is: policies, then functions, then tables.
-- DROP POLICY requires the table to exist, and the old and new schemas do not share
-- every table, so each drop is skipped when that table is already gone.
do $$
declare
  item text;
  targets text[] := array[
    'public.profiles.profiles_select',
    'public.groups.groups_select',
    'public.members.members_select',
    'public.expenses.expenses_select',
    'public.expense_shares.shares_select',
    'public.activity.activity_select',
    'public.settlements.settlements_select',
    'public.approvals.approvals_select',
    'public.transfers.transfers_select',
    'public.people.people_select',
    'public.friendships.friendships_select',
    'public.group_members.group_members_select',
    'public.expense_payers.payers_select',
    'public.payments.payments_select'
  ];
begin
  foreach item in array targets loop
    if to_regclass(split_part(item, '.', 1) || '.' || split_part(item, '.', 2)) is not null then
      execute format(
        'drop policy if exists %I on %I.%I',
        split_part(item, '.', 3),
        split_part(item, '.', 1),
        split_part(item, '.', 2)
      );
    end if;
  end loop;
end $$;

do $$
begin
  alter publication supabase_realtime drop table public.transfers;
exception when others then null;
end $$;
do $$
begin
  alter publication supabase_realtime drop table public.settlements;
exception when others then null;
end $$;
do $$
begin
  alter publication supabase_realtime drop table public.approvals;
exception when others then null;
end $$;
do $$
begin
  alter publication supabase_realtime drop table public.payments;
exception when others then null;
end $$;

drop function if exists private.my_group_ids();
drop function if exists private.my_person_id();

drop table if exists public.bot_drafts;
drop table if exists public.bot_messages;
drop table if exists public.approvals;
drop table if exists public.transfers;
drop table if exists public.settlements;
drop table if exists public.activity;
drop table if exists public.payments;
drop table if exists public.expense_shares;
drop table if exists public.expense_payers;
drop table if exists public.expenses;
drop table if exists public.group_members;
drop table if exists public.members;
drop table if exists public.friendships;
drop table if exists public.people;
drop table if exists public.groups;

alter table public.profiles add column if not exists email text;

update public.profiles p
set email = u.email
from auth.users u
where p.id = u.id
  and (p.email is null or p.email = '');

update public.profiles
set email = id::text || '@users.caele.app'
where email is null or email = '';

alter table public.profiles alter column email set not null;
alter table public.profiles alter column phone10 drop not null;

create unique index if not exists profiles_email_lower_idx on public.profiles (lower(email));

create table public.people (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  profile_id uuid unique references public.profiles (id) on delete set null,
  display_name text not null,
  email text,
  phone10 text,
  created_by uuid references public.profiles (id) on delete set null,
  constraint people_phone_digits check (phone10 is null or phone10 ~ '^[0-9]{10}$'),
  constraint people_contact check (email is not null or phone10 is not null or profile_id is not null)
);
create unique index people_email_lower_idx on public.people (lower(email)) where email is not null;
create unique index people_phone_idx on public.people (phone10) where phone10 is not null;

create table public.friendships (
  owner_id uuid not null references public.profiles (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, person_id)
);
create index friendships_person_idx on public.friendships (person_id);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  created_by uuid not null references public.profiles (id),
  simplify_debts boolean not null default true,
  invite_token text not null unique
);

create table public.group_members (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  group_id uuid not null references public.groups (id) on delete cascade,
  person_id uuid not null references public.people (id),
  role text not null default 'member' check (role in ('owner', 'member')),
  unique (group_id, person_id)
);
create index group_members_person_idx on public.group_members (person_id);
create index group_members_group_idx on public.group_members (group_id);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  group_id uuid references public.groups (id) on delete cascade,
  amount_cents integer not null check (amount_cents > 0),
  description text not null,
  category text not null,
  spent_on date not null,
  notes text,
  receipt_path text,
  split_mode text not null check (split_mode in ('equal', 'exact', 'percent', 'shares')),
  created_by uuid references public.profiles (id)
);
create index expenses_group_idx on public.expenses (group_id) where deleted_at is null;

create table public.expense_payers (
  expense_id uuid not null references public.expenses (id) on delete cascade,
  person_id uuid not null references public.people (id),
  amount_cents integer not null check (amount_cents > 0),
  primary key (expense_id, person_id)
);
create index expense_payers_person_idx on public.expense_payers (person_id);

create table public.expense_shares (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses (id) on delete cascade,
  person_id uuid not null references public.people (id),
  amount_cents integer not null check (amount_cents >= 0),
  exact_cents integer,
  percent_bps integer,
  share_units integer,
  unique (expense_id, person_id)
);
create index expense_shares_person_idx on public.expense_shares (person_id);
create index expense_shares_expense_idx on public.expense_shares (expense_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  group_id uuid references public.groups (id) on delete cascade,
  debtor_person_id uuid not null references public.people (id),
  creditor_person_id uuid not null references public.people (id),
  amount_cents integer not null check (amount_cents > 0),
  charge_cents integer not null check (charge_cents > 0),
  method text not null check (method in ('codi', 'cash')),
  intent text not null check (intent in ('pay', 'request')),
  status text not null check (status in ('pending', 'sent', 'paid', 'expired', 'failed', 'blocked_account')),
  created_by uuid references public.profiles (id),
  pey_transaction_id text unique,
  pey_codi_id text,
  pey_qr_id text unique,
  qr_image text,
  qr_string text,
  num_ref text not null,
  bank_account_id text,
  expires_at timestamptz,
  paid_at timestamptz,
  tracking_key text,
  failure text,
  check (debtor_person_id <> creditor_person_id)
);
create index payments_group_idx on public.payments (group_id);
create index payments_debtor_idx on public.payments (debtor_person_id);
create index payments_creditor_idx on public.payments (creditor_person_id);
create index payments_open_idx on public.payments (group_id, debtor_person_id, creditor_person_id)
  where status in ('pending', 'sent');

create table public.activity (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  group_id uuid references public.groups (id) on delete cascade,
  actor_person_id uuid references public.people (id) on delete set null,
  kind text not null,
  summary text not null,
  visible_person_ids uuid[] not null default '{}'
);
create index activity_group_idx on public.activity (group_id, created_at desc);
create index activity_visible_idx on public.activity using gin (visible_person_ids);

-- Who the signed-in user is, as a person. Security definer so policies do not recurse.
-- The body checks auth.uid(). The schema is not exposed by the API.
create function private.my_person_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
  from public.people p
  where p.profile_id = (select auth.uid())
  limit 1;
$$;

create function private.my_group_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.group_id
  from public.group_members m
  where m.person_id = (
    select p.id from public.people p where p.profile_id = (select auth.uid()) limit 1
  );
$$;

revoke all on function private.my_person_id() from public, anon, authenticated;
revoke all on function private.my_group_ids() from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.my_person_id() to authenticated;
grant execute on function private.my_group_ids() to authenticated;

alter table public.people enable row level security;
alter table public.friendships enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_payers enable row level security;
alter table public.expense_shares enable row level security;
alter table public.payments enable row level security;
alter table public.activity enable row level security;

create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or id in (
      select p.profile_id from public.people p
      where p.id in (
        select gm.person_id from public.group_members gm
        where gm.group_id in (select private.my_group_ids())
      )
      and p.profile_id is not null
    )
  );

create policy people_select on public.people
  for select to authenticated
  using (
    profile_id = (select auth.uid())
    or id = (select private.my_person_id())
    or id in (
      select gm.person_id from public.group_members gm
      where gm.group_id in (select private.my_group_ids())
    )
    or id in (
      select f.person_id from public.friendships f
      where f.owner_id = (select auth.uid())
    )
  );

create policy friendships_select on public.friendships
  for select to authenticated
  using (owner_id = (select auth.uid()) or person_id = (select private.my_person_id()));

create policy groups_select on public.groups
  for select to authenticated
  using (id in (select private.my_group_ids()));

create policy group_members_select on public.group_members
  for select to authenticated
  using (group_id in (select private.my_group_ids()));

create policy expenses_select on public.expenses
  for select to authenticated
  using (
    group_id in (select private.my_group_ids())
    or (
      group_id is null
      and (
        exists (
          select 1 from public.expense_payers p
          where p.expense_id = id and p.person_id = (select private.my_person_id())
        )
        or exists (
          select 1 from public.expense_shares s
          where s.expense_id = id and s.person_id = (select private.my_person_id())
        )
      )
    )
  );

create policy payers_select on public.expense_payers
  for select to authenticated
  using (
    exists (
      select 1 from public.expenses e
      where e.id = expense_id
        and (
          e.group_id in (select private.my_group_ids())
          or person_id = (select private.my_person_id())
        )
    )
  );

create policy shares_select on public.expense_shares
  for select to authenticated
  using (
    exists (
      select 1 from public.expenses e
      where e.id = expense_id
        and (
          e.group_id in (select private.my_group_ids())
          or person_id = (select private.my_person_id())
        )
    )
  );

create policy payments_select on public.payments
  for select to authenticated
  using (
    group_id in (select private.my_group_ids())
    or debtor_person_id = (select private.my_person_id())
    or creditor_person_id = (select private.my_person_id())
  );

create policy activity_select on public.activity
  for select to authenticated
  using (
    group_id in (select private.my_group_ids())
    or (select private.my_person_id()) = any (visible_person_ids)
  );

revoke all on all tables in schema public from anon, authenticated;
grant select on
  public.profiles,
  public.people,
  public.friendships,
  public.groups,
  public.group_members,
  public.expenses,
  public.expense_payers,
  public.expense_shares,
  public.payments,
  public.activity
to authenticated;

-- pey_events stays service-role only (no policies, no grant).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts',
  'receipts',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do nothing;

alter table public.payments replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.payments;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
