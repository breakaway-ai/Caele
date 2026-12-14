import { Suspense } from "react";
import Link from "next/link";
import { requireProfile } from "@/lib/auth/current";
import { homeFor } from "@/lib/service/home";
import { Emoji3D, type EmojiName } from "@/components/emoji-3d";
import { BalanceFigure, Money } from "@/components/money";
import { PageSkeleton } from "@/components/page-skeleton";
import { Button } from "@/components/ui/button";
import { formatWhen } from "@/lib/domain/time";
import { peyMode } from "@/lib/env";

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Tus cuentas</h1>
        <p className="text-sm text-muted-foreground">Lo que te deben y lo que debes, en todos tus grupos.</p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <DashboardData />
      </Suspense>
    </div>
  );
}

async function DashboardData() {
  const profile = await requireProfile();
  const home = await homeFor(profile);
  const mock = peyMode() === "mock";
  const staleClabe = !mock && profile.peyBankAccountId?.startsWith("mock_");
  const validating = Boolean(profile.peyBankAccountId) && !staleClabe && (profile.codiStatus === "pending" || profile.codiStatus === "processing");
  const clabeError = !staleClabe && profile.codiStatus === "error";
  const needsClabe = staleClabe || profile.codiStatus !== "active" || !profile.peyBankAccountId;
  return (
    <>
      {needsClabe ? (
        <Link href="/app/cuenta" className="rounded-2xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">
          {staleClabe
            ? "Vuelve a registrar tu CLABE para recibir en tu banco."
            : validating
              ? "Tu CLABE está en validación con Banxico (hasta 5 días hábiles). Cuando Banxico la active podrás cobrar con CoDi."
              : clabeError
                ? "Tu CLABE no se pudo activar. Revísala y regístrala otra vez."
                : mock
                  ? "Registra tu CLABE para que te puedan pagar con CoDi. En la demo queda lista al momento."
                  : "Registra tu CLABE para que te puedan pagar con CoDi. Banxico puede tardar hasta 5 días hábiles."}
        </Link>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border bg-card p-4">
          <BalanceFigure cents={home.owedToYou} label="Te deben" />
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <BalanceFigure cents={-home.youOwe} label="Debes" />
        </div>
      </div>

      <div className="grid items-start gap-6 md:grid-cols-2">
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Grupos</h2>
          <Button variant="outline" size="sm" render={<Link href="/app/grupos/nuevo" />}>
            Nuevo
          </Button>
        </div>
        {home.cards.length === 0 ? (
          <Empty art="taco" title="Todavía no hay grupos" body="Crea uno e invita con un enlace. Los gastos viven ahí." href="/app/grupos/nuevo" cta="Crear grupo" />
        ) : (
          <ul className="flex flex-col gap-2">
            {home.cards.map((card) => (
              <li key={card.group.id}>
                <Link href={`/app/g/${card.group.id}`} className="lift flex items-center justify-between rounded-2xl border bg-card px-4 py-4">
                  <span>
                    <span className="block font-medium">{card.group.name}</span>
                    <span className="text-sm text-muted-foreground">{card.people.length} personas</span>
                  </span>
                  <BalanceFigure cents={card.yourCents} size="sm" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Amigos</h2>
          <Button variant="ghost" size="sm" render={<Link href="/app/amigos" />}>
            Ver todos
          </Button>
        </div>
        {home.friends.length === 0 ? (
          <Empty art="handshake" title="Agrega a alguien" body="Con nombre y correo o celular, aunque todavía no tenga cuenta." href="/app/amigos" cta="Agregar" />
        ) : (
          <ul className="flex flex-col gap-2">
            {home.friends.slice(0, 5).map((friend) => (
              <li key={friend.person.id}>
                <Link href={`/app/amigos/${friend.person.id}`} className="flex items-center justify-between rounded-2xl border bg-card px-4 py-3">
                  <span className="font-medium">{friend.person.displayName}</span>
                  <span className={friend.cents < 0 ? "text-owe" : "text-primary"}>
                    <Money cents={Math.abs(friend.cents)} />
                    <span className="ml-2 text-xs text-muted-foreground">{friend.cents > 0 ? "te debe" : friend.cents < 0 ? "le debes" : "a mano"}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      </div>

      <section>
        <h2 className="mb-3 font-semibold">Actividad</h2>
        <ActivityList items={home.activity.slice(0, 6)} />
      </section>
    </>
  );
}

export function Empty({ title, body, href, cta, art = "receipt" }: { title: string; body: string; href: string; cta: string; art?: EmojiName }) {
  return (
    <div className="rounded-2xl border border-dashed bg-card px-5 py-8 text-center">
      <Emoji3D name={art} size={96} alt="" className="mx-auto" />
      <p className="mt-3 font-medium">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
      <Button className="mt-4 h-11" render={<Link href={href} />}>
        {cta}
      </Button>
    </div>
  );
}

export function ActivityList({ items }: { items: { id: string; summary: string; createdAt: string; groupName?: string | null }[] }) {
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-card px-5 py-8 text-center">
        <Emoji3D name="receipt" size={88} alt="" className="mx-auto" />
        <p className="mt-3 text-sm text-muted-foreground">Cuando haya gastos o pagos, aparecen aquí.</p>
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {items
        .filter((item, index) => index === 0 || item.summary !== items[index - 1]?.summary)
        .map((item) => (
        <li key={item.id} className="rounded-2xl border bg-card px-4 py-3">
          <p className="text-sm">{item.summary}</p>
          <p className="text-xs text-muted-foreground">
            {item.groupName ? `${item.groupName} · ` : ""}
            {formatWhen(item.createdAt)}
          </p>
        </li>
      ))}
    </ul>
  );
}
