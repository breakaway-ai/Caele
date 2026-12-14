"use client";

import { useOptimistic, useState } from "react";
import Link from "next/link";
import { deleteExpenseAction } from "@/server/actions";
import { Money } from "@/components/money";
import { PendingButton } from "@/components/pending-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export type ExpenseRowModel = {
  id: string;
  href: string;
  description: string;
  meta: string;
  detail: string;
  amountCents: number;
  canDelete: boolean;
};

export function GroupExpenses({ rows, back }: { rows: ExpenseRowModel[]; back: string }) {
  const [visible, remove] = useOptimistic(rows, (current: ExpenseRowModel[], id: string) => current.filter((row) => row.id !== id));
  if (visible.length === 0) {
    return <p className="rounded-2xl border border-dashed px-4 py-6 text-sm text-muted-foreground">Todavía no hay gastos.</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {visible.map((row) => (
        <li key={row.id} className="flex items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3">
          <Link href={row.href} className="min-w-0">
            <span className="block truncate font-medium">{row.description}</span>
            <span className="block text-xs text-muted-foreground">{row.meta}</span>
            <span className="block text-xs text-muted-foreground">{row.detail}</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="font-semibold tabular-nums">
              <Money cents={row.amountCents} />
            </span>
            {row.canDelete ? <DeleteExpense id={row.id} back={back} onRemove={() => remove(row.id)} /> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

function DeleteExpense({ id, back, onRemove }: { id: string; back: string; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button type="button" variant="ghost" size="sm" />}>Borrar</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>¿Borrar este gasto?</DialogTitle>
          <DialogDescription>Se quita de las cuentas del grupo.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button type="button" variant="outline" />}>Cancelar</DialogClose>
          <form
            action={async () => {
              onRemove();
              await deleteExpenseAction(id, back);
            }}
          >
            <PendingButton variant="destructive" idle="Sí, borrar" busy="Borrando…" />
          </form>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
