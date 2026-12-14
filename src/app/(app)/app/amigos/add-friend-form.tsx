"use client";

import { useState } from "react";
import { useActionState } from "react";
import { PersonDraftFields } from "@/components/person-draft-fields";
import { PendingButton } from "@/components/pending-button";
import { needsContact, type PickablePerson } from "@/lib/people/pick";
import { addFriendAction } from "@/server/actions";

export function AddFriendForm({ people = [] }: { people?: PickablePerson[] }) {
  const [state, action] = useActionState(addFriendAction, { error: "" });
  const [localError, setLocalError] = useState("");

  function guard(event: React.FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    if (
      !needsContact({
        personId: String(data.get("personId") ?? ""),
        email: String(data.get("email") ?? ""),
        phone: String(data.get("phone") ?? ""),
      })
    ) {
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
      <PersonDraftFields people={people} idPrefix="friend" />
      <PendingButton className="h-11" idle="Agregar" busy="Guardando…" />
    </form>
  );
}
