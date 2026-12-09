-- Itemized receipts. Additive: nothing existing is dropped or rewritten.
-- Safe to run again. Expenses saved before this migration stay as they are.
-- The server writes with the service role. Members can read a receipt only
-- when they can already see that expense.

create table if not exists public.receipts (
  expense_id uuid primary key references public.expenses (id) on delete cascade,
  merchant text,
  tax_cents integer not null default 0 check (tax_cents >= 0),
  tip_cents integer not null default 0 check (tip_cents >= 0),
  discount_cents integer not null default 0 check (discount_cents >= 0),
  adjustment_mode text not null default 'proportional'
    check (adjustment_mode in ('proportional', 'even'))
);

create table if not exists public.receipt_items (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses (id) on delete cascade,
  position integer not null check (position >= 0),
  name text not null,
  quantity integer not null check (quantity > 0),
  unit_cents integer not null check (unit_cents >= 0),
  line_cents integer not null check (line_cents >= 0),
  unique (expense_id, position)
);
create index if not exists receipt_items_expense_idx on public.receipt_items (expense_id);

create table if not exists public.receipt_assignments (
  item_id uuid not null references public.receipt_items (id) on delete cascade,
  person_id uuid not null references public.people (id),
  units integer check (units is null or units > 0),
  primary key (item_id, person_id)
);
create index if not exists receipt_assignments_person_idx on public.receipt_assignments (person_id);

alter table public.receipts enable row level security;
alter table public.receipt_items enable row level security;
alter table public.receipt_assignments enable row level security;

drop policy if exists receipts_select on public.receipts;
create policy receipts_select on public.receipts
  for select to authenticated
  using (
    exists (
      select 1 from public.expenses e
      where e.id = expense_id
        and (
          e.group_id in (select private.my_group_ids())
          or exists (
            select 1 from public.expense_shares s
            where s.expense_id = e.id and s.person_id = (select private.my_person_id())
          )
          or exists (
            select 1 from public.expense_payers p
            where p.expense_id = e.id and p.person_id = (select private.my_person_id())
          )
        )
    )
  );

drop policy if exists receipt_items_select on public.receipt_items;
create policy receipt_items_select on public.receipt_items
  for select to authenticated
  using (
    exists (
      select 1 from public.expenses e
      where e.id = expense_id
        and (
          e.group_id in (select private.my_group_ids())
          or exists (
            select 1 from public.expense_shares s
            where s.expense_id = e.id and s.person_id = (select private.my_person_id())
          )
          or exists (
            select 1 from public.expense_payers p
            where p.expense_id = e.id and p.person_id = (select private.my_person_id())
          )
        )
    )
  );

drop policy if exists receipt_assignments_select on public.receipt_assignments;
create policy receipt_assignments_select on public.receipt_assignments
  for select to authenticated
  using (
    exists (
      select 1
      from public.receipt_items i
      join public.expenses e on e.id = i.expense_id
      where i.id = item_id
        and (
          e.group_id in (select private.my_group_ids())
          or exists (
            select 1 from public.expense_shares s
            where s.expense_id = e.id and s.person_id = (select private.my_person_id())
          )
          or exists (
            select 1 from public.expense_payers p
            where p.expense_id = e.id and p.person_id = (select private.my_person_id())
          )
        )
    )
  );

revoke all on public.receipts, public.receipt_items, public.receipt_assignments from anon, authenticated;
grant select on public.receipts, public.receipt_items, public.receipt_assignments to authenticated;
