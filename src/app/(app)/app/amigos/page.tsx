import { Suspense } from "react";
import Link from "next/link";
import { requireProfile } from "@/lib/auth/current";
import { homeFor } from "@/lib/service/home";
import { knownFriends } from "@/lib/service/people";
import { Money } from "@/components/money";
import { PageSkeleton } from "@/components/page-skeleton";
import { AddFriendForm } from "./add-friend-form";
import { Empty } from "../page";

export default function AmigosPage() {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Amigos</h1>
        <p className="text-sm text-muted-foreground">El saldo junta lo de todos los grupos en los que coinciden.</p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <FriendList />
      </Suspense>
      <Suspense fallback={<AddFriendForm />}>
        <AddFriendSection />
      </Suspense>
    </div>
  );
}

async function AddFriendSection() {
  const profile = await requireProfile();
  const people = await knownFriends(profile, { excludeFriends: true });
  return <AddFriendForm people={people} />;
}

async function FriendList() {
  const profile = await requireProfile();
  const home = await homeFor(profile);
  return (
    <>
      {home.friends.length === 0 ? (
        <Empty art="handshake" title="Todavía no hay amigos" body="Agrega a una persona o crea un grupo. El saldo junta lo de todos lados." href="/app/grupos/nuevo" cta="Crear grupo" />
      ) : (
        <ul className="flex flex-col gap-2">
          {home.friends.map((friend) => (
            <li key={friend.person.id}>
              <Link href={`/app/amigos/${friend.person.id}`} className="lift flex items-center justify-between rounded-2xl border bg-card px-4 py-3">
                <span>
                  <span className="block font-medium">{friend.person.displayName}</span>
                  <span className="text-xs text-muted-foreground">{friend.person.email ?? friend.person.phone10 ?? "Sin contacto"}</span>
                </span>
                <span className={friend.cents < 0 ? "text-owe" : "text-primary"}>
                  <Money cents={Math.abs(friend.cents)} />
                  <span className="ml-2 text-xs text-muted-foreground">
                    {friend.cents > 0 ? "te debe" : friend.cents < 0 ? "le debes" : "a mano"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
