"use client";

import { useActionState } from "react";
import { logoutAction, profileAction } from "@/server/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ProfileForms({
  name,
  phone,
  holder,
}: {
  name: string;
  phone: string;
  holder: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      <MiniForm intent="name" label="Nombre" name="name" defaultValue={name} button="Guardar nombre" />
      <MiniForm intent="phone" label="Celular de 10 dígitos" name="phone" defaultValue={phone} button="Guardar celular" />
      <ClabeForm holder={holder} />
      <form action={logoutAction}>
        <Button type="submit" variant="outline" className="h-11">
          Cerrar sesión
        </Button>
      </form>
    </div>
  );
}

function MiniForm({
  intent,
  label,
  name,
  defaultValue,
  button,
}: {
  intent: string;
  label: string;
  name: string;
  defaultValue: string;
  button: string;
}) {
  const [state, action, pending] = useActionState(profileAction, { error: "" });
  return (
    <form action={action} className="flex flex-col gap-2 rounded-2xl border bg-card p-4">
      <input type="hidden" name="intent" value={intent} />
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} defaultValue={defaultValue} />
      <Button type="submit" disabled={pending} variant="outline" className="h-11">
        {button}
      </Button>
    </form>
  );
}

function ClabeForm({ holder }: { holder: string }) {
  const [state, action, pending] = useActionState(profileAction, { error: "" });
  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
      <input type="hidden" name="intent" value="clabe" />
      <div>
        <p className="font-medium">CLABE para recibir</p>
        <p className="mt-1 text-sm text-muted-foreground">
          pey la registra y cada cobro llega ahí. Banxico puede tardar hasta 5 días hábiles en pasarla a activa. Cáele no se queda con el dinero.
        </p>
      </div>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="holder">Titular</Label>
        <Input id="holder" name="holder" defaultValue={holder} autoComplete="name" />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="clabe">CLABE de 18 dígitos</Label>
        <Input id="clabe" name="clabe" inputMode="numeric" autoComplete="off" placeholder="012180000000000000" />
      </div>
      <Button type="submit" disabled={pending} className="h-11">
        {pending ? "Registrando…" : "Registrar CLABE"}
      </Button>
    </form>
  );
}

export function RefreshClabe() {
  const [state, action, pending] = useActionState(profileAction, { error: "" });
  return (
    <form action={action}>
      <input type="hidden" name="intent" value="refresh" />
      {state.error ? <p className="mb-2 text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" disabled={pending} variant="outline" size="sm">
        {pending ? "Consultando…" : "Actualizar estado"}
      </Button>
    </form>
  );
}
