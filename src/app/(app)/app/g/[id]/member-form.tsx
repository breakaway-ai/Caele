"use client";

import { useState } from "react";
import { useActionState } from "react";
import { PersonDraftFields } from "@/components/person-draft-fields";
import { PendingButton } from "@/components/pending-button";
import { needsContact, type PickablePerson } from "@/lib/people/pick";
import type { FormState } from "@/server/actions";

export function MemberForm({
  action,
  people,
  active,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  people: PickablePerson[];
  active?: boolean;
}) {
  const [state, formAction] = useActionState(action, { error: "" });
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
    <form action={formAction} onSubmit={guard} className="grid gap-3">
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <PersonDraftFields people={people} idPrefix="member" active={active} />
      <PendingButton className="h-11" idle="Agregar" busy="Agregando…" />
    </form>
  );
}
