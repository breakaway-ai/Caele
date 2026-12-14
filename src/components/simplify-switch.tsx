"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Switch } from "@/components/ui/switch";
import { simplifyAction } from "@/server/actions";

export function SimplifySwitch({ groupId, checked, showTitle = true }: { groupId: string; checked: boolean; showTitle?: boolean }) {
  const [on, setOn] = useState(checked);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <label className="flex items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3">
      <span>
        {showTitle ? <span className="block text-sm font-medium">Simplificar deudas</span> : null}
        <span className="block text-sm text-muted-foreground">
          {pending ? "Guardando…" : on ? "Menos transferencias: el que más debe le paga al que más le deben." : "Cada gasto conserva a quién le debes."}
        </span>
      </span>
      <Switch
        checked={on}
        disabled={pending}
        onCheckedChange={(next) => {
          setOn(next);
          start(async () => {
            await simplifyAction(groupId, next);
            router.refresh();
          });
        }}
        aria-label="Simplificar deudas"
      />
    </label>
  );
}
