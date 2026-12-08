-- Delivery of business-initiated WhatsApp notices.
-- Missing columns must not block a settlement: the app writes them in a
-- separate update and ignores a failure. Apply this before relying on the
-- status shown on the settlement screen.

alter table public.approvals
  add column if not exists notify_status text,
  add column if not exists notify_error text;

alter table public.approvals drop constraint if exists approvals_notify_status_check;
alter table public.approvals
  add constraint approvals_notify_status_check
  check (notify_status is null or notify_status in ('mock', 'text', 'template', 'failed'));

alter table public.transfers
  add column if not exists notify_error text;
