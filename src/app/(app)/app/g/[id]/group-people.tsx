"use client";

import { useState } from "react";
import { firstName, initials } from "@/components/expense-form-model";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { PickablePerson } from "@/lib/people/pick";
import type { FormState } from "@/server/actions";
import { MemberForm } from "./member-form";

export function GroupPeople({
  people,
  suggestions,
  meId,
  inviteUrl,
  action,
}: {
  people: { id: string; displayName: string; profileId: string | null }[];
  suggestions: PickablePerson[];
  meId: string;
  inviteUrl: string;
  action: (state: FormState, formData: FormData) => Promise<FormState>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section className="rounded-2xl border bg-card p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight">Integrantes</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {people.map((person) => (
              <li key={person.id} className="inline-flex items-center gap-2 rounded-full border bg-background py-1 pr-3 pl-1 text-sm">
                <span className="grid size-7 place-items-center rounded-full bg-primary/15 text-[0.7rem] font-semibold text-primary" aria-hidden>
                  {initials(person.displayName)}
                </span>
                <span>{person.id === meId ? "tú" : firstName(person.displayName)}</span>
                {!person.profileId ? <span className="text-muted-foreground">· sin cuenta</span> : null}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <CopyButton value={inviteUrl} label="Invitar" doneLabel="¡Enlace copiado!" className="h-10" />
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger render={<Button type="button" className="h-10" />}>Agregar persona</DialogTrigger>
            <DialogContent className="top-auto! right-0! bottom-0! left-0! max-h-[85dvh] w-full! max-w-none! translate-none! overflow-y-auto rounded-t-2xl rounded-b-none pb-6 sm:top-1/2! sm:right-auto! sm:bottom-auto! sm:left-1/2! sm:w-full! sm:max-w-md! sm:translate-x-[-50%]! sm:translate-y-[-50%]! sm:rounded-2xl sm:pb-4">
              <DialogHeader>
                <DialogTitle>Agregar persona</DialogTitle>
                <DialogDescription>
                  {suggestions.length > 0
                    ? "Elige a alguien que ya conoces, o escribe nombre y celular."
                    : "Con correo o celular puede reclamar su lugar."}
                </DialogDescription>
              </DialogHeader>
              <MemberForm action={action} people={suggestions} active={open} />
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </section>
  );
}
