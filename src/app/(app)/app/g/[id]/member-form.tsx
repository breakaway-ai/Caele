"use client";

import { useActionState } from "react";
import type { FormState } from "@/server/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function MemberForm({ action }: { action: (state: FormState, formData: FormData) => Promise<FormState> }) {
  const [state, formAction, pending] = useActionState(action, { error: "" });
  return (
    <form action={formAction} className="grid gap-3 rounded-2xl border bg-card p-4">
      <p className="text-sm font-medium">Agregar a alguien que aún no está</p>
      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="member-name">Nombre</Label>
        <Input id="member-name" name="name" required />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="member-email">Correo</Label>
          <Input id="member-email" name="email" type="email" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="member-phone">Celular</Label>
          <Input id="member-phone" name="phone" inputMode="tel" />
        </div>
      </div>
      <Button type="submit" disabled={pending} variant="outline" className="h-11">
        {pending ? "Agregando…" : "Agregar"}
      </Button>
    </form>
  );
}
