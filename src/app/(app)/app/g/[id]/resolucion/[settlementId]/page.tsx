import Link from "next/link";
import { notFound } from "next/navigation";
import { LiveRefresh } from "@/components/refresh";
import { ErrorNote } from "@/components/ui";
import { Submit } from "@/components/submit";
import { requireProfile } from "@/lib/auth/current";
import { formatMXN } from "@/lib/domain/money";
import { AppError } from "@/lib/service/common";
import { settlementView } from "@/lib/service/settlements";
import { approveAction, cancelSettlementAction, rejectAction, resendAction, simulateAction } from "@/server/actions";

function NoticeStatus({ status, error }: { status: string | null; error: string | null }) {
  if (status === "failed") {
    return <span className="block text-xs break-words text-bugambilia-deep">No se pudo avisar por WhatsApp. {error}</span>;
  }
  if (status === "template") {
    return <span className="block text-xs text-tinta-suave">Plantilla de WhatsApp enviada</span>;
  }
  if (status === "text" || status === "mock") {
    return <span className="block text-xs text-tinta-suave">Avisado por WhatsApp</span>;
  }
  return null;
}

const STATUS: Record<string, string> = {
  proposed: "Esperando que todas las personas aprueben",
  collecting: "Cobrando con CoDi",
  settled: "Saldada",
  cancelled: "Cancelada",
  expired: "Venció",
};

export default async function ResolucionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; settlementId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id, settlementId } = await params;
  const query = await searchParams;
  const profile = await requireProfile();
  let view;
  try {
    view = await settlementView(profile, settlementId);
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
  if (view.settlement.groupId !== id) notFound();
  const live = view.settlement.status === "proposed" || view.settlement.status === "collecting";
  const mine = view.yourApproval;

  return (
    <div className="grid gap-4">
      <LiveRefresh active={live} />
      <Link className="text-sm font-bold" href={`/app/g/${id}`}>
        ← {view.group?.name}
      </Link>
      <div className="flex items-start justify-between gap-3">
        <h1 className="display text-4xl">Resolución</h1>
        {view.settlement.status === "settled" ? <span className="stamp">Saldado</span> : null}
      </div>
      <p className="notice">{STATUS[view.settlement.status] ?? view.settlement.status}</p>
      <ErrorNote error={query.error} />
      {view.demoCents !== null ? (
        <p className="text-sm text-tinta-suave">
          Modo demo: cada cobro CoDi es de {formatMXN(view.demoCents)}. La deuda que ves abajo es la real.
        </p>
      ) : null}

      <section className="grid gap-2">
        <h2 className="font-extrabold">Aprobaciones</h2>
        <ul className="grid gap-2">
          {view.approvals.map((approval) => (
            <li key={approval.memberId} className="card flex items-center justify-between gap-3 p-3 text-sm">
              <span className="min-w-0">
                <span className="font-bold">{approval.name}</span>
                {!approval.hasAccount ? <span className="block text-xs text-tinta-suave">Aprueba por WhatsApp</span> : null}
                <NoticeStatus status={approval.notifyStatus} error={approval.notifyError} />
              </span>
              <span className="shrink-0 font-extrabold">
                {approval.status === "approved" ? "Sí" : approval.status === "rejected" ? "No" : "Pendiente"}
              </span>
            </li>
          ))}
        </ul>
        {view.settlement.status === "proposed" && mine?.status === "pending" ? (
          <div className="grid grid-cols-2 gap-2">
            <form action={approveAction}>
              <input type="hidden" name="settlementId" value={settlementId} />
              <input type="hidden" name="groupId" value={id} />
              <Submit className="btn btn-primary btn-block">Apruebo</Submit>
            </form>
            <form action={rejectAction}>
              <input type="hidden" name="settlementId" value={settlementId} />
              <input type="hidden" name="groupId" value={id} />
              <Submit className="btn btn-ghost btn-block">No</Submit>
            </form>
          </div>
        ) : null}
        {view.settlement.status === "proposed" ? (
          <form action={cancelSettlementAction}>
            <input type="hidden" name="settlementId" value={settlementId} />
            <input type="hidden" name="groupId" value={id} />
            <Submit className="btn btn-danger">Cancelar resolución</Submit>
          </form>
        ) : null}
      </section>

      <section className="grid gap-3">
        <h2 className="font-extrabold">Cobros</h2>
        {view.transfers.length === 0 ? <p className="text-sm text-tinta-suave">No había nada que cobrar.</p> : null}
        {view.transfers.map((transfer) => (
          <article key={transfer.id} className="cuenta">
            <div className="grid gap-2 p-4">
              <p className="text-sm text-tinta-suave">
                {transfer.fromName} → {transfer.toName}
              </p>
              <p className="figure text-3xl">{formatMXN(transfer.amountCents)}</p>
              <p className="text-sm font-bold">
                {transfer.status === "paid"
                  ? "Pagado con CoDi"
                  : transfer.status === "sent"
                    ? "Cobro enviado"
                    : transfer.status === "blocked_account"
                      ? "Falta la CLABE de quien recibe"
                      : transfer.status === "expired"
                        ? "El cobro venció"
                        : transfer.status === "failed"
                          ? "No se pudo crear el cobro"
                          : "Esperando aprobaciones"}
              </p>
              {transfer.failure ? <p className="text-sm text-tinta-suave">{transfer.failure}</p> : null}
              {transfer.notifyError ? (
                <p className="text-sm break-words text-bugambilia-deep">WhatsApp: {transfer.notifyError}</p>
              ) : null}
              {transfer.trackingKey ? <p className="text-xs text-tinta-suave">Rastreo {transfer.trackingKey}</p> : null}
              {view.mockPey && transfer.status === "sent" ? (
                <div className="grid gap-2">
                  <div className="grid h-36 place-items-center rounded-2xl bg-noche text-center text-limon">
                    <p className="font-extrabold">QR CoDi simulado</p>
                    <p className="text-xs">Ref {transfer.numRef}</p>
                  </div>
                  <form action={simulateAction}>
                    <input type="hidden" name="transferId" value={transfer.id} />
                    <input type="hidden" name="settlementId" value={settlementId} />
                    <input type="hidden" name="groupId" value={id} />
                    <Submit className="btn btn-limon btn-block">Simular pago CoDi</Submit>
                  </form>
                </div>
              ) : null}
              {!view.mockPey && transfer.qrImage && transfer.status === "sent" ? (
                // The QR is a payment image pey rendered, not a content photo.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  alt={`QR CoDi para pagar ${formatMXN(transfer.amountCents)} a ${transfer.toName}`}
                  className="h-44 w-44 rounded-xl bg-white p-2"
                  src={`data:image/png;base64,${transfer.qrImage}`}
                />
              ) : null}
            </div>
          </article>
        ))}
        {view.settlement.status === "collecting" && view.transfers.some((transfer) => ["expired", "failed", "blocked_account"].includes(transfer.status)) ? (
          <form action={resendAction}>
            <input type="hidden" name="settlementId" value={settlementId} />
            <input type="hidden" name="groupId" value={id} />
            <Submit className="btn btn-noche btn-block">Reenviar cobros</Submit>
          </form>
        ) : null}
      </section>
    </div>
  );
}
