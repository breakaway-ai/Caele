"use client";

import { useState } from "react";
import { useActionState } from "react";
import { addFriendAction } from "@/server/actions";
import { PendingButton } from "@/components/pending-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AddFriendForm() {
  const [state, action] = useActionState(addFriendAction, { error: "" });
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [localError, setLocalError] = useState("");

  function guard(event: React.FormEvent<HTMLFormElement>) {
    if (email.trim() || phone.trim()) {
      setLocalError("");
      return;
    }
    event.preventDefault();
    setLocalError("Pon un correo o un celular, si no no puede reclamar su lugar.");
  }

  const error = localError || state.error;
  return (
    <form action={action} onSubmit={guard} className="grid gap-3 rounded-2xl border bg-card p-4">
      <p className="font-medium">Nueva persona</p>
      <p className="text-sm text-muted-foreground">No necesita cuenta. Con su correo o celular podrá reclamarla al registrarse.</p>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">Nombre</Label>
        <Input id="name" name="name" required value={name} onChange={(event) => setName(event.target.value)} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Correo</Label>
          <Input id="email" name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="phone">Celular</Label>
          <Input id="phone" name="phone" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
        </div>
      </div>
      <PendingButton className="h-11" idle="Agregar" busy="Guardando…" />
    </form>
  );
}
