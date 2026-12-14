import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { requireProfile } from "@/lib/auth/current";
import { formatMXN } from "@/lib/domain/money";
import { AppError, db } from "@/lib/service/common";
import { paymentView } from "@/lib/service/payments";
import { LiveRefresh } from "@/components/live-refresh";
import { PaidCelebration } from "@/components/celebrate";
import { simulateAction } from "@/server/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const labels: Record<string, string> = {
  pending: "Preparando",
  sent: "Esperando el pago",
  paid: "Pagado",
  expired: "Venció",
  failed: "No se pudo cobrar",
  blocked_account: "CLABE sin activar",
};

export default async function PagoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const profile = await requireProfile();
  let view;
  try {
    view = await paymentView(profile, id);
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
  const { payment, debtor, creditor, youPay, youReceive, leftCents, demoCents, mockPey } = view;
  const creditorProfile = creditor.profileId ? await db().profile(creditor.profileId) : null;
  const creditorFirst = creditor.displayName.split(" ")[0];
  const last4 = creditorProfile?.clabeLast4;
  const settled = payment.status === "paid" && leftCents === 0;
  const partial = payment.status === "paid" && leftCents !== null && leftCents > 0;
  const back = payment.groupId ? `/app/g/${payment.groupId}` : "/app";
  const waiting = payment.status === "sent" || payment.status === "pending";
  return (
    <div className="flex flex-col gap-5">
      <LiveRefresh active={waiting} paymentId={payment.id} />
      <Link href={back} className="text-sm text-muted-foreground">
        ← Volver
      </Link>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {payment.method === "cash" ? "Pago en efectivo" : "Cobro CoDi"}
          </h1>
          <p className="text-muted-foreground">
            {youPay ? `Le pagas a ${creditor.displayName.split(" ")[0]}` : youReceive ? `${debtor.displayName.split(" ")[0]} te paga` : `${debtor.displayName} → ${creditor.displayName}`}
          </p>
        </div>
        <Badge variant={payment.status === "paid" ? "default" : payment.status === "failed" ? "destructive" : "secondary"}>
          {labels[payment.status] ?? payment.status}
        </Badge>
      </div>
      {query.error ? (
        <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {query.error}
        </p>
      ) : null}
      <p className="text-4xl font-semibold tabular-nums">{formatMXN(payment.amountCents)}</p>
      {payment.method === "codi" && payment.bankAccountId ? (
        <p className="rounded-2xl border bg-card px-4 py-3 text-sm" role="status">
          El cobro entra a {creditorFirst}
          {last4 ? `, CLABE terminación ${last4}` : ""}.{" "}
          {payment.chargeCents !== payment.amountCents
            ? `Durante el Hackatón México 2026 el cobro CoDi es de ${formatMXN(payment.chargeCents)}; en el grupo se marca como saldado ${formatMXN(payment.amountCents)}.`
            : `El banco cobra ${formatMXN(payment.chargeCents)}.`}
        </p>
      ) : null}
      {mockPey && payment.method === "codi" ? (
        <p className="rounded-2xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">
          Modo demo: {demoCents ? `el banco vería ${formatMXN(demoCents)} y el grupo sigue viendo ${formatMXN(payment.amountCents)}. ` : ""}
          No se mueve dinero de ningún banco.
        </p>
      ) : null}
      {payment.failure && payment.status !== "paid" ? (
        <p className="rounded-2xl border bg-card px-4 py-3 text-sm" role="status">
          {payment.failure}
        </p>
      ) : null}
      {payment.status === "paid" ? (
        <div className="flex flex-col items-center gap-2 rounded-3xl border bg-card px-6 py-8 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-primary text-primary-foreground">
            <Check className="size-7" strokeWidth={2.75} />
          </span>
          <p className="text-lg font-semibold">{settled ? "¡Saldado!" : "Pago recibido"}</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            {partial
              ? `Abonaste ${formatMXN(payment.amountCents)}, quedan ${formatMXN(leftCents ?? 0)}.`
              : payment.method === "codi"
                ? mockPey
                  ? "Modo demo: el centavo no es un depósito real. Cuando la CLABE ya está activa, el dinero entra al banco de quien cobra."
                  : payment.bankAccountId
                    ? `El dinero fue a la cuenta de ${creditorFirst}${last4 ? `, CLABE terminación ${last4}` : ""}.`
                    : "El pago quedó registrado."
                : "Quedó apuntado como pago en efectivo."}
          </p>
        </div>
      ) : null}
      <PaidCelebration id={payment.id} active={settled} />
      {payment.status !== "paid" && payment.method === "codi" && payment.qrImage ? (
        <figure className="flex flex-col items-center gap-3 rounded-3xl border bg-white p-6 text-neutral-900">
          {/* The QR is a payment code; the alt text describes the action, not the pixels. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt={`Código CoDi para pagar ${formatMXN(payment.amountCents)} a ${creditor.displayName}`}
            src={`data:image/png;base64,${payment.qrImage}`}
            width={280}
            height={280}
            className="h-auto w-full max-w-[280px]"
          />
          <figcaption className="text-center text-sm text-neutral-600">
            {youPay
              ? "También te mandamos la notificación a tu app de banco. Si no llega, escanea este QR con CoDi."
              : `Le pedimos el pago a ${debtor.displayName}. Puede escanear este QR desde su app de banco.`}
          </figcaption>
        </figure>
      ) : null}
      {mockPey && payment.method === "codi" && payment.status === "sent" ? (
        <form action={simulateAction.bind(null, payment.id)}>
          <Button type="submit" className="h-11 w-full">
            Simular pago CoDi
          </Button>
        </form>
      ) : null}
      {payment.status === "expired" || payment.status === "failed" ? (
        <Button render={<Link href={`/app/saldar?group=${payment.groupId ?? ""}&from=${payment.debtorPersonId}&to=${payment.creditorPersonId}`} />}>
          Intentar de nuevo
        </Button>
      ) : null}
      {payment.status === "paid" ? null : (
        <p className="text-xs text-muted-foreground">
          El cobro vence a los 6 minutos.
          {payment.bankAccountId
            ? ` El dinero entra a la cuenta de ${creditorFirst}.`
            : " CoDi manda una notificación a la app del banco y deja un QR."}
        </p>
      )}
    </div>
  );
}
