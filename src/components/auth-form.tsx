"use client";

import { useActionState } from "react";
import Link from "next/link";
import { loginAction, signupAction, type FormState } from "@/server/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AuthForm({
  mode,
  invite,
  next,
}: {
  mode: "login" | "signup";
  invite?: string;
  next?: string;
}) {
  const action = mode === "login" ? loginAction : signupAction;
  const [state, formAction, pending] = useActionState(action, { error: "" } satisfies FormState);
  return (
    <form action={formAction} className="flex flex-col gap-4">
      {invite ? <input type="hidden" name="invite" value={invite} /> : null}
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {state.error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
      {mode === "signup" ? (
        <Field label="Nombre" name="name" autoComplete="name" required />
      ) : null}
      <Field label="Correo" name="email" type="email" autoComplete="email" required />
      <Field label="Contraseña" name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required />
      {mode === "signup" ? (
        <Field label="Celular (10 dígitos, para CoDi)" name="phone" inputMode="tel" autoComplete="tel" />
      ) : null}
      <Button type="submit" disabled={pending} className="h-11">
        {pending ? "Un momento…" : mode === "login" ? "Entrar" : "Crear cuenta"}
      </Button>
      <p className="text-sm text-muted-foreground">
        {mode === "login" ? (
          <>
            ¿Aún no tienes cuenta?{" "}
            <Link className="font-medium text-primary underline-offset-4 hover:underline" href={invite ? `/registro?invite=${invite}` : "/registro"}>
              Regístrate
            </Link>
          </>
        ) : (
          <>
            ¿Ya tienes cuenta?{" "}
            <Link className="font-medium text-primary underline-offset-4 hover:underline" href={invite ? `/entrar?invite=${invite}` : "/entrar"}>
              Entra
            </Link>
          </>
        )}
      </p>
    </form>
  );
}

function Field({ label, name, ...props }: { label: string; name: string } & React.ComponentProps<"input">) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} {...props} />
    </div>
  );
}
