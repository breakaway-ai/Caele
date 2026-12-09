"use client";

import type { MouseEvent } from "react";
import { cashAction, codiAction } from "@/server/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SettleForm({
  groupId,
  debtorId,
  creditorId,
  back,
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
  function setIntent(value: string) {
    return (event: MouseEvent<HTMLButtonElement>) => {
      const field = event.currentTarget.form?.elements.namedItem("intent");
      if (field && "value" in field) field.value = value;
    };
  }

  return (
    <form className="flex flex-col gap-4 rounded-2xl border bg-card p-4">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="debtor" value={debtorId} />
      <input type="hidden" name="creditor" value={creditorId} />
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="intent" defaultValue="pay" />
      <div className="flex flex-col gap-2">
        <Label htmlFor="amount">Monto (MXN)</Label>
        <Input id="amount" name="amount" inputMode="decimal" defaultValue={pesos} />
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <div className="flex flex-col gap-2">
        {youPay ? (
          <Button type="submit" className="h-11" formAction={codiAction} onClick={setIntent("pay")}>
            Pagar con CoDi
          </Button>
        ) : null}
        {youReceive ? (
          <Button type="submit" className="h-11" formAction={codiAction} onClick={setIntent("request")}>
            Cobrar con CoDi
          </Button>
        ) : null}
        <Button type="submit" variant="outline" className="h-11" formAction={cashAction} onClick={setIntent("pay")}>
          Registrar pago en efectivo
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{note}</p>
    </form>
  );
}
