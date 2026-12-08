import Link from "next/link";
import { requireProfile } from "@/lib/auth/current";
import { formatWhen } from "@/lib/domain/time";
import { activityFor } from "@/lib/service/groups";

export default async function ActividadPage() {
  const items = await activityFor(await requireProfile());
  return (
    <div className="grid gap-4">
      <h1 className="display text-4xl">Actividad</h1>
      {items.length === 0 ? <p className="text-tinta-suave">Cuando alguien apunte un gasto, aparece aquí.</p> : null}
      <ol className="grid gap-2">
        {items.map((item) => (
          <li key={item.id}>
            <Link href={`/app/g/${item.groupId}`} className="card block p-3 no-underline">
              <p className="text-xs font-extrabold text-tinta-suave">
                {item.emoji} {item.groupName} · {formatWhen(item.createdAt)}
              </p>
              <p className="mt-1 font-bold text-tinta">{item.summary}</p>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
