import { createGroupAction } from "@/server/actions";
import { ErrorNote } from "@/components/ui";
import { Submit } from "@/components/submit";

const EMOJIS = ["🌊", "🏠", "🌮", "🎉", "✈️", "🐶"];

export default async function NuevoGrupoPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  return (
    <div className="grid gap-4">
      <h1 className="display text-4xl">Nuevo grupo</h1>
      <ErrorNote error={params.error} />
      <form action={createGroupAction} className="grid gap-3">
        <label className="label">
          Nombre
          <input className="field" name="name" required minLength={2} maxLength={60} placeholder="Viaje a Oaxaca" />
        </label>
        <label className="label">
          Emoji
          <input className="field" name="emoji" maxLength={4} defaultValue="💸" />
        </label>
        <p className="text-sm text-tinta-suave">Ideas: {EMOJIS.join(" ")}</p>
        <Submit className="btn btn-primary btn-block">Crear grupo</Submit>
      </form>
    </div>
  );
}
