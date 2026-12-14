"use client";

import { useState } from "react";
import { useActionState } from "react";
import { logoutAction, profileAction } from "@/server/actions";
import { PendingButton } from "@/components/pending-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LogoutButton({ className = "" }: { className?: string }) {
  return (
    <form action={logoutAction}>
      <PendingButton variant="outline" className={className || "h-11"} idle="Cerrar sesión" busy="Saliendo…" />
    </form>
  );
}

export function AccountForm({
  name,
  phone,
  holder,
  clabeLast4,
  clabeState = "none",
}: {
  name: string;
  phone: string;
  holder: string;
  clabeLast4: string | null;
  clabeState?: "active" | "validating" | "simulated" | "none";
}) {
  const [state, action] = useActionState(profileAction, { error: "" });
  const [values, setValues] = useState({ name, phone, holder, clabe: "" });
  const [changing, setChanging] = useState(false);
  const registered = Boolean(clabeLast4);
  const showClabe = !registered || changing;

  return (
    <form action={action} className="flex flex-col gap-4 rounded-2xl border bg-card p-4">
      <input type="hidden" name="intent" value="account" />
      <div>
        <p className="font-medium">Tus datos</p>
        <p className="mt-1 text-sm text-muted-foreground">Nombre, celular y la cuenta donde te depositan.</p>
      </div>
      {state.error ? (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">Nombre</Label>
        <Input id="name" name="name" value={values.name} autoComplete="name" onChange={(event) => setValues({ ...values, name: event.target.value })} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="phone">Celular de 10 dígitos</Label>
        <Input
          id="phone"
          name="phone"
          inputMode="tel"
          autoComplete="tel"
          value={values.phone}
          onChange={(event) => setValues({ ...values, phone: event.target.value })}
        />
      </div>
      {registered && !changing ? (
        <div className="rounded-2xl bg-secondary px-3 py-3 text-sm text-secondary-foreground">
          {clabeState === "active" ? (
            <>
              <p className="font-medium">CLABE registrada</p>
              <p className="mt-1">Terminación {clabeLast4}. Los cobros entran a tu banco. Cáele no se queda con el dinero.</p>
            </>
          ) : clabeState === "validating" ? (
            <>
              <p className="font-medium">CLABE terminación {clabeLast4}</p>
              <p className="mt-1">Tu CLABE está en validación con Banxico (hasta 5 días hábiles). Mientras tanto, tus cobros llegan a la cuenta de respaldo de Cáele.</p>
            </>
          ) : clabeState === "simulated" ? (
            <>
              <p className="font-medium">CLABE simulada</p>
              <p className="mt-1">Terminación {clabeLast4}. En la demo queda lista al momento.</p>
            </>
          ) : (
            <>
              <p className="font-medium">CLABE terminación {clabeLast4}</p>
              <p className="mt-1">Vuelve a registrar tu CLABE para recibir en tu banco.</p>
            </>
          )}
          <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setChanging(true)}>
            Cambiar
          </Button>
        </div>
      ) : null}
      {showClabe ? (
        <>
          <div className="flex flex-col gap-2">
            <Label htmlFor="holder">Titular</Label>
            <Input
              id="holder"
              name="holder"
              autoComplete="name"
              value={values.holder}
              onChange={(event) => setValues({ ...values, holder: event.target.value })}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="clabe">CLABE de 18 dígitos</Label>
            <Input
              id="clabe"
              name="clabe"
              inputMode="numeric"
              autoComplete="off"
              placeholder="012180000000000000"
              value={values.clabe}
              onChange={(event) => setValues({ ...values, clabe: event.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              La registramos con Banxico. Puede tardar hasta 5 días hábiles. Mientras se activa, tus cobros llegan a la cuenta de respaldo de Cáele.
            </p>
          </div>
        </>
      ) : null}
      <PendingButton className="h-11" idle="Guardar" busy="Guardando…" />
    </form>
  );
}

export function RefreshClabe() {
  const [state, action] = useActionState(profileAction, { error: "" });
  return (
    <form action={action}>
      <input type="hidden" name="intent" value="refresh" />
      {state.error ? <p className="mb-2 text-sm text-destructive">{state.error}</p> : null}
      <PendingButton variant="outline" size="sm" idle="Actualizar estado" busy="Consultando…" />
    </form>
  );
}
