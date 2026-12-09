"use client";

import { useActionState } from "react";
import { addFriendAction } from "@/server/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AddFriendForm() {
  const [state, action, pending] = useActionState(addFriendAction, { error: "" });
  return (
    <form action={action} className="grid gap-3 rounded-2xl border bg-card p-4">
      <p className="font-medium">Nueva persona</p>
      <p className="text-sm text-muted-foreground">No necesita cuenta. Con su correo o celular podrá reclamarla al registrarse.</p>
      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">Nombre</Label>
        <Input id="name" name="name" required />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Correo</Label>
          <Input id="email" name="email" type="email" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="phone">Celular</Label>
          <Input id="phone" name="phone" inputMode="tel" />
        </div>
      </div>
      <Button type="submit" disabled={pending} className="h-11">
        {pending ? "Guardando…" : "Agregar"}
      </Button>
    </form>
  );
}
