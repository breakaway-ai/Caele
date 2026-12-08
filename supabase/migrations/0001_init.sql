-- Cáele: groups, expenses, settlements and CoDi charges.
-- Money is integer centavos. The server writes with the service role
-- after checking the session. Signed-in members can read their groups.
-- Nothing here trusts user_metadata.

create schema if not exists private;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  display_name text not null,
  phone10 text not null unique,
  account_holder_name text,
  clabe_last4 text,
  pey_bank_account_id text unique,
  codi_status text not null default 'none'
    check (codi_status in ('none', 'pending', 'processing', 'active', 'error')),
  codi_error text
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  emoji text not null default '💸',
  created_by uuid not null references public.profiles (id)
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  group_id uuid not null references public.groups (id) on delete cascade,
  profile_id uuid references public.profiles (id) on delete set null,
  display_name text not null,
  phone10 text not null,
  role text not null default 'member' check (role in ('owner', 'member')),
  unique (group_id, phone10)
);
create index members_profile_idx on public.members (profile_id);
create index members_phone_idx on public.members (phone10);
create index members_group_idx on public.members (group_id);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  group_id uuid not null references public.groups (id) on delete cascade,
  payer_member_id uuid not null references public.members (id),
  amount_cents integer not null check (amount_cents > 0),
  description text not null,
  category text not null,
  spent_on date not null,
  split_mode text not null check (split_mode in ('equal', 'exact', 'percent', 'shares')),
  created_by uuid references public.profiles (id)
);
create index expenses_group_idx on public.expenses (group_id) where deleted_at is null;

create table public.expense_shares (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses (id) on delete cascade,
  member_id uuid not null references public.members (id),
  amount_cents integer not null check (amount_cents >= 0),
  exact_cents integer,
  percent_bps integer,
  share_units integer,
  unique (expense_id, member_id)
);
create index expense_shares_expense_idx on public.expense_shares (expense_id);

create table public.activity (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  group_id uuid not null references public.groups (id) on delete cascade,
  actor_member_id uuid references public.members (id) on delete set null,
  kind text not null,
  summary text not null
);
create index activity_group_idx on public.activity (group_id, created_at desc);

create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  group_id uuid not null references public.groups (id) on delete cascade,
  proposed_by_member_id uuid not null references public.members (id),
  status text not null check (status in ('proposed', 'collecting', 'settled', 'cancelled', 'expired')),
  expires_at timestamptz not null,
  settled_at timestamptz
);
create index settlements_group_idx on public.settlements (group_id);
create unique index settlements_one_open_idx on public.settlements (group_id)
  where status in ('proposed', 'collecting');

create table public.approvals (
  settlement_id uuid not null references public.settlements (id) on delete cascade,
  member_id uuid not null references public.members (id),
  status text not null check (status in ('pending', 'approved', 'rejected')),
  channel text check (channel in ('web', 'whatsapp', 'auto')),
  decided_at timestamptz,
  primary key (settlement_id, member_id)
);

create table public.transfers (
  id uuid primary key default gen_random_uuid(),
  settlement_id uuid not null references public.settlements (id) on delete cascade,
  debtor_member_id uuid not null references public.members (id),
  creditor_member_id uuid not null references public.members (id),
  amount_cents integer not null check (amount_cents > 0),
  charge_cents integer not null check (charge_cents > 0),
  status text not null check (status in ('pending', 'sent', 'paid', 'expired', 'failed', 'blocked_account')),
  pey_transaction_id text unique,
  pey_codi_id text,
  pey_qr_id text unique,
  qr_image text,
  qr_token text,
  num_ref text not null,
  bank_account_id text,
  expires_at timestamptz,
  paid_at timestamptz,
  tracking_key text,
  failure text
);
create index transfers_settlement_idx on public.transfers (settlement_id);

create table public.pey_events (
  webhook_id text primary key,
  created_at timestamptz not null default now(),
  type text not null,
  payload jsonb not null,
  note text,
  processed_at timestamptz
);

create table public.bot_messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  phone10 text not null,
  direction text not null check (direction in ('in', 'out')),
  body text not null,
  wa_message_id text unique
);
create index bot_messages_phone_idx on public.bot_messages (phone10, created_at);

create table public.bot_drafts (
  phone10 text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

-- Groups of the signed-in user. Security definer so the policy does not recurse
-- through members RLS. The body checks auth.uid(); the schema is not exposed by the API.
create function private.my_group_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.group_id
  from public.members m
  where m.profile_id = (select auth.uid());
$$;

revoke all on function private.my_group_ids() from public;
grant usage on schema private to authenticated;
grant execute on function private.my_group_ids() to authenticated;

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.members enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_shares enable row level security;
alter table public.activity enable row level security;
alter table public.settlements enable row level security;
alter table public.approvals enable row level security;
alter table public.transfers enable row level security;
alter table public.pey_events enable row level security;
alter table public.bot_messages enable row level security;
alter table public.bot_drafts enable row level security;

create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or id in (
      select m.profile_id from public.members m
      where m.group_id in (select private.my_group_ids())
        and m.profile_id is not null
    )
  );

create policy groups_select on public.groups
  for select to authenticated
  using (id in (select private.my_group_ids()));

create policy members_select on public.members
  for select to authenticated
  using (group_id in (select private.my_group_ids()));

create policy expenses_select on public.expenses
  for select to authenticated
  using (group_id in (select private.my_group_ids()));

create policy shares_select on public.expense_shares
  for select to authenticated
  using (
    exists (
      select 1 from public.expenses e
      where e.id = expense_id
        and e.group_id in (select private.my_group_ids())
    )
  );

create policy activity_select on public.activity
  for select to authenticated
  using (group_id in (select private.my_group_ids()));

create policy settlements_select on public.settlements
  for select to authenticated
  using (group_id in (select private.my_group_ids()));

create policy approvals_select on public.approvals
  for select to authenticated
  using (
    exists (
      select 1 from public.settlements s
      where s.id = settlement_id
        and s.group_id in (select private.my_group_ids())
    )
  );

create policy transfers_select on public.transfers
  for select to authenticated
  using (
    exists (
      select 1 from public.settlements s
      where s.id = settlement_id
        and s.group_id in (select private.my_group_ids())
    )
  );

-- pey_events, bot_messages and bot_drafts: service role only. No policies.

revoke all on all tables in schema public from anon, authenticated;
grant select on
  public.profiles,
  public.groups,
  public.members,
  public.expenses,
  public.expense_shares,
  public.activity,
  public.settlements,
  public.approvals,
  public.transfers
to authenticated;

alter table public.transfers replica identity full;
alter table public.settlements replica identity full;
alter table public.approvals replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.transfers, public.settlements, public.approvals;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
