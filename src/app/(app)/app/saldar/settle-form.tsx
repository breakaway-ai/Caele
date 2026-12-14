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
  demo = false,
  demoCents = null,
  noPhone = false,
  codiReady = false,
  blockNote = null,
  collectorName,
  collectorLast4 = null,
  hackathonCents = null,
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
  demo?: boolean;
  demoCents?: number | null;
  noPhone?: boolean;
  codiReady?: boolean;
  blockNote?: string | null;
  collectorName: string;
  collectorLast4?: string | null;
  hackathonCents?: number | null;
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
      {demo ? (
        <p className="rounded-2xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">
          Modo demo: {demoCents ? `el banco vería ${formatMXN(demoCents)}. ` : ""}No se mueve dinero de ningún banco. El saldo del grupo sí se actualiza.
        </p>
      ) : null}
      {noPhone ? (
        <p className="rounded-2xl border bg-card px-4 py-3 text-sm" role="status">
          Sin celular de 10 dígitos no sale la notificación a la app del banco. El QR sí sirve.
        </p>
      ) : null}
      {codiReady ? (
        <p className="rounded-2xl border bg-card px-4 py-3 text-sm" role="status">
          El cobro entra a {collectorName}
          {collectorLast4 ? `, CLABE terminación ${collectorLast4}` : ""}.{" "}
          {hackathonCents
            ? `Durante el Hackatón México 2026 el cobro CoDi es de ${formatMXN(hackathonCents)}; en el grupo se marca como saldado el monto de arriba.`
            : `El banco cobra el monto de arriba.`}
        </p>
      ) : blockNote ? (
        <p className="rounded-2xl border bg-card px-4 py-3 text-sm" role="status">
          {blockNote}
        </p>
      ) : null}
      <div className="flex flex-col gap-2">
        {youPay ? (
          <PendingButton name="channel" value="codi-pay" className="h-11" disabled={over || !codiReady} idle="Pagar con CoDi" busy="Enviando…" />
        ) : null}
        {youReceive ? (
          <PendingButton name="channel" value="codi-request" className="h-11" disabled={over || !codiReady} idle="Cobrar con CoDi" busy="Enviando…" />
        ) : null}
        <PendingButton name="channel" value="cash" variant="outline" className="h-11" disabled={over} idle="Registrar pago en efectivo" busy="Guardando…" />
      </div>
      <p className="text-xs text-muted-foreground">{note}</p>
    </form>
  );
}
