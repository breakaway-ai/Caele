import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth/current";
import { debtSentence, settledSentence } from "@/lib/domain/balance";
import { formatMXN } from "@/lib/domain/money";
import { chargeableBankAccountId, debtInContext } from "@/lib/service/payments";
import { demoChargeCents, peyMode } from "@/lib/env";
import { loadPerson } from "@/lib/service/people";
import { db } from "@/lib/service/common";
import { Button } from "@/components/ui/button";
import { SettleForm } from "./settle-form";

export default async function SaldarPage({
  searchParams,
}: {
  searchParams: Promise<{ group?: string; from?: string; to?: string; cash?: string; error?: string }>;
}) {
  const query = await searchParams;
  if (!query.from || !query.to) notFound();
  const profile = await requireProfile();
  const me = await loadPerson(profile);
  const groupId = query.group || null;
  if (groupId && !(await db().memberInGroup(groupId, me.id))) notFound();
  const [debtor, creditor, owed] = await Promise.all([
    db().person(query.from),
    db().person(query.to),
    debtInContext(groupId, query.from, query.to),
  ]);
  if (!debtor || !creditor) notFound();
  if (owed <= 0) {
    return (
      <div className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold">Ya están a mano</h1>
        <p className="text-muted-foreground">
          {settledSentence({ meId: me.id, fromId: debtor.id, toId: creditor.id, fromName: debtor.displayName, toName: creditor.displayName })}
        </p>
        <Button variant="outline" render={<Link href={groupId ? `/app/g/${groupId}` : "/app"} />}>
          Volver
        </Button>
      </div>
    );
  }
  const back = groupId ? `/app/g/${groupId}` : `/app/amigos/${me.id === debtor.id ? creditor.id : debtor.id}`;
  const youPay = me.id === debtor.id;
  const youReceive = me.id === creditor.id;
  const creditorProfile = creditor.profileId ? await db().profile(creditor.profileId) : null;
  const ownClabe = Boolean(
    creditorProfile?.codiStatus === "active" && chargeableBankAccountId(creditorProfile.peyBankAccountId),
  );
  const pesos = (owed / 100).toFixed(2);
  return (
    <div className="flex flex-col gap-5">
      <Link href={back} className="text-sm text-muted-foreground">
        ← Volver
      </Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Saldar</h1>
        <p className="mt-1 text-muted-foreground">
          {debtSentence({
            meId: me.id,
            fromId: debtor.id,
            toId: creditor.id,
            fromName: debtor.displayName,
            toName: creditor.displayName,
            amount: formatMXN(owed),
          })}
          .
        </p>
      </div>
      {query.error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {query.error}
        </p>
      ) : null}
      <SettleForm
        groupId={groupId ?? ""}
        debtorId={debtor.id}
        creditorId={creditor.id}
        back={back}
        pesos={pesos}
        hint={`Puedes pagar solo una parte. El máximo es ${formatMXN(owed)}.`}
        youPay={youPay}
        youReceive={youReceive}
        demo={peyMode() === "mock" || demoChargeCents() !== null}
        demoCents={demoChargeCents()}
        noPhone={!debtor.phone10}
        platformFallback={!ownClabe}
        note={`CoDi manda una notificación a la app de banco de ${debtor.displayName.split(" ")[0]} y muestra un QR. El dinero entra a la CLABE de ${creditor.displayName.split(" ")[0]}, no a Cáele.${creditor.profileId ? "" : " Quien recibe todavía no tiene cuenta, así que el cobro espera a que registre su CLABE."}`}
      />
    </div>
  );
}
