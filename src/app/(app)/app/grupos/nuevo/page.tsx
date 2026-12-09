"use client";

import { useActionState } from "react";
import Link from "next/link";
import { createGroupAction } from "@/server/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function NuevoGrupoPage() {
  const [state, action, pending] = useActionState(createGroupAction, { error: "" });
  return (
    <div className="flex flex-col gap-5">
      <Link href="/app/grupos" className="text-sm text-muted-foreground">
        ← Grupos
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Nuevo grupo</h1>
      <form action={action} className="flex flex-col gap-4">
        {state.error ? (
          <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
            {state.error}
          </p>
        ) : null}
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Nombre</Label>
          <Input id="name" name="name" placeholder="Viaje, depa, cena…" required />
        </div>
        <Button type="submit" disabled={pending} className="h-11">
          {pending ? "Creando…" : "Crear grupo"}
        </Button>
      </form>
    </div>
  );
}
