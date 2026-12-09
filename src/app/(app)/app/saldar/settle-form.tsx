"use client";

import { useState } from "react";
import { useActionState } from "react";
import { settleAction } from "@/server/actions";
import { formatMXN, parsePesos } from "@/lib/domain/money";
import { PendingButton } from "@/components/pending-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SettleForm({
  groupId,
  debtorId,
  creditorId,
  pesos,
  hint,
  youPay,
  youReceive,
  note,
}: {
  groupId: string;
  debtorId: string;
  creditorId: string;
  back: string;
  pesos: string;
  hint: string;
  youPay: boolean;
  youReceive: boolean;
  note: string;
}) {
  const [state, action] = useActionState(settleAction, { error: "" });
  const [amount, setAmount] = useState(pesos);
  const typed = parsePesos(amount);
  const max = parsePesos(pesos) ?? 0;
  const over = typed !== null && max > 0 && typed > max;

  return (
    <form action={action} className="flex flex-col gap-4 rounded-2xl border bg-card p-4">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="debtor" value={debtorId} />
      <input type="hidden" name="creditor" value={creditorId} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="amount">Monto (MXN)</Label>
        <Input id="amount" name="amount" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      {over ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          Te pasas por {formatMXN((typed ?? 0) - max)}.
        </p>
      ) : null}
      {state.error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
      <div className="flex flex-col gap-2">
        {youPay ? <PendingButton name="channel" value="codi-pay" className="h-11" disabled={over} idle="Pagar con CoDi" busy="Enviando…" /> : null}
        {youReceive ? <PendingButton name="channel" value="codi-request" className="h-11" disabled={over} idle="Cobrar con CoDi" busy="Enviando…" /> : null}
        <PendingButton name="channel" value="cash" variant="outline" className="h-11" disabled={over} idle="Registrar pago en efectivo" busy="Guardando…" />
      </div>
      <p className="text-xs text-muted-foreground">{note}</p>
    </form>
  );
}
