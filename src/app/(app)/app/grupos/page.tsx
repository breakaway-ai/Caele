import Link from "next/link";
import { requireProfile } from "@/lib/auth/current";
import { homeFor } from "@/lib/service/groups";

export default async function GruposPage() {
  const home = await homeFor(await requireProfile());
  return (
    <div className="grid gap-4">
      <div className="flex items-end justify-between">
        <h1 className="display text-4xl">Grupos</h1>
        <Link className="btn btn-primary" href="/app/grupos/nuevo">
          Nuevo
        </Link>
      </div>
      <ul className="grid gap-2">
        {home.groups.map((group) => (
          <li key={group.id}>
            <Link href={`/app/g/${group.id}`} className="card block p-4 no-underline">
              <span className="text-2xl">{group.emoji}</span>
              <span className="mt-1 block font-extrabold text-tinta">{group.name}</span>
              <span className="text-sm text-tinta-suave">{group.memberCount} personas</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
