import Link from "next/link";
import { requireProfile } from "@/lib/auth/current";
import { homeFor } from "@/lib/service/groups";
import { formatMXN } from "@/lib/domain/money";
import { netLabel } from "@/components/ui";

export default async function InicioPage() {
  const profile = await requireProfile();
  const home = await homeFor(profile);
  return (
    <div className="grid gap-4">
      <h1 className="display text-4xl">Hola, {profile.displayName.split(" ")[0]}.</h1>
      <div className="grid grid-cols-2 gap-3">
        <article className="card p-3">
          <p className="text-xs font-extrabold tracking-wide text-tinta-suave uppercase">Debes</p>
          <p className="figure mt-1 text-2xl text-bugambilia-deep">{formatMXN(home.youOweCents)}</p>
        </article>
        <article className="card p-3">
          <p className="text-xs font-extrabold tracking-wide text-tinta-suave uppercase">Te deben</p>
          <p className="figure mt-1 text-2xl text-jade">{formatMXN(home.owedToYouCents)}</p>
        </article>
      </div>

      <section className="cuenta">
        <div className="p-4">
          <h2 className="font-extrabold">Para quedar tablas</h2>
          <p className="mt-1 text-xs text-tinta-suave">Junta a la misma persona en todos tus grupos y deja el menor número de transferencias. CoDi se cobra grupo por grupo.</p>
          {home.plan.length === 0 ? (
            <p className="mt-2 text-sm text-tinta-suave">Nadie le debe a nadie. Qué elegancia.</p>
          ) : (
            <ul className="mt-3 grid gap-2">
              {home.plan.map((row) => {
                const yours = row.fromPhone === profile.phone10 || row.toPhone === profile.phone10;
                return (
                  <li key={`${row.fromPhone}-${row.toPhone}`} className="flex justify-between text-sm">
                    <span>
                      {yours ? "" : "Entre los demás: "}
                      {row.fromName.split(" ")[0]} → {row.toName.split(" ")[0]}
                    </span>
                    <span className="font-extrabold">{formatMXN(row.amountCents)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <section className="grid gap-2">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold">Tus grupos</h2>
          <Link className="text-sm font-bold text-bugambilia-deep" href="/app/grupos/nuevo">
            Nuevo
          </Link>
        </div>
        {home.groups.map((group) => {
          const label = netLabel(group.yourCents);
          return (
            <Link key={group.id} href={`/app/g/${group.id}`} className="card flex items-center justify-between p-3 no-underline">
              <span>
                <span className="text-xl" aria-hidden>
                  {group.emoji}
                </span>{" "}
                <span className="font-extrabold text-tinta">{group.name}</span>
                <span className="mt-0.5 block text-xs text-tinta-suave">{group.memberCount} personas</span>
              </span>
              <span className={label.kind === "owe" ? "font-extrabold text-bugambilia-deep" : label.kind === "owed" ? "font-extrabold text-jade" : "text-tinta-suave"}>
                {label.kind === "plain" ? "A mano" : `${label.text} ${formatMXN(Math.abs(group.yourCents))}`}
              </span>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
