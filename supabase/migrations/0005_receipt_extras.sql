-- Servicio and shipping on an itemized receipt.
-- Additive. Existing receipts get 0. Safe to run again.

alter table public.receipts
  add column if not exists extra_cents integer not null default 0 check (extra_cents >= 0);
