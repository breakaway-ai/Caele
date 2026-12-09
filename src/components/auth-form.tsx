"use client";

import { useState } from "react";
import { useActionState } from "react";
import Link from "next/link";
import { loginAction, signupAction, type FormState } from "@/server/actions";
import { PendingButton } from "@/components/pending-button";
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
  const [state, formAction] = useActionState(action, { error: "" } satisfies FormState);
  const [values, setValues] = useState({ name: "", email: "", password: "", phone: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate() {
    const nextErrors: Record<string, string> = {};
    if (mode === "signup" && values.name.trim().length < 2) nextErrors.name = "Escribe tu nombre.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) nextErrors.email = "Escribe un correo válido.";
    if (values.password.length < 8) nextErrors.password = "Mínimo 8 caracteres.";
    return nextErrors;
  }

  return (
    <form
      noValidate
      action={formAction}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        const found = validate();
        setErrors(found);
        if (Object.keys(found).length > 0) event.preventDefault();
      }}
    >
      {invite ? <input type="hidden" name="invite" value={invite} /> : null}
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {mode === "signup" ? (
        <Field
          label="Nombre"
          name="name"
          autoComplete="name"
          value={values.name}
          error={errors.name}
          onChange={(value) => setValues({ ...values, name: value })}
        />
      ) : null}
      <Field
        label="Correo"
        name="email"
        type="email"
        autoComplete="email"
        value={values.email}
        error={errors.email}
        onChange={(value) => setValues({ ...values, email: value })}
      />
      <Field
        label="Contraseña"
        name="password"
        type="password"
        autoComplete={mode === "login" ? "current-password" : "new-password"}
        value={values.password}
        error={errors.password}
        hint={mode === "signup" ? "Mínimo 8 caracteres." : undefined}
        onChange={(value) => setValues({ ...values, password: value })}
      />
      {mode === "signup" ? (
        <Field
          label="Celular (opcional)"
          name="phone"
          inputMode="tel"
          autoComplete="tel"
          value={values.phone}
          onChange={(value) => setValues({ ...values, phone: value })}
        />
      ) : null}
      <PendingButton className="h-11" idle={mode === "login" ? "Entrar" : "Crear cuenta"} busy="Un momento…" />
      {state.error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive" role="alert">
          {state.error}
        </p>
      ) : null}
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

function Field({
  label,
  name,
  error,
  hint,
  value,
  onChange,
  ...props
}: {
  label: string;
  name: string;
  error?: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
} & Omit<React.ComponentProps<"input">, "value" | "onChange" | "name">) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} value={value} aria-invalid={error ? true : undefined} onChange={(event) => onChange(event.target.value)} {...props} />
      {hint ? <p className="min-h-5 text-xs text-muted-foreground">{error ? "" : hint}</p> : null}
      <p className="min-h-5 text-sm text-destructive">{error ?? ""}</p>
    </div>
  );
}
