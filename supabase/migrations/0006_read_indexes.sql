-- Faster group timelines and open CoDi lookups.
-- Additive. Safe to run again. This file is not applied by the app:
-- run it in Supabase when you are ready.

create index if not exists expenses_group_spent_idx
  on public.expenses (group_id, spent_on desc, created_at desc)
  where deleted_at is null;

create index if not exists payments_group_created_idx
  on public.payments (group_id, created_at desc);

create index if not exists payments_open_status_idx
  on public.payments (status, expires_at)
  where status in ('pending', 'sent');

create index if not exists activity_created_idx
  on public.activity (created_at desc);
