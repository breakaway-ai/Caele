import QRCode from "qrcode";
import { appUrl, chargeAmountCents, demoChargeCents, peyMode, requirePeyWebhookSecret } from "@/lib/env";
import { formatMXN } from "@/lib/domain/money";
import { CHARGE_TTL_SECONDS, createPush, createQr, getTransaction } from "@/lib/pey/client";
import { signedPaymentRequest } from "@/lib/pey/sign";
import { handlePeyEvent, verifyPeyWebhook, type PeyEvent, type WebhookRepo } from "@/lib/pey/webhook";
import type { Group, Member, Profile, Settlement, Transfer } from "@/lib/data/types";
import { notifyProactive, type NotifyResult } from "@/lib/whatsapp/send";
import { approvalNotice, chargeNotice, paymentNotice, reminderNotice, settledNotice } from "@/lib/whatsapp/templates";
import { AppError, db, groupBooks, memberName, namedPlan, requireMember } from "./common";

function numRef(): string {
  return String(Math.floor(1_000_000 + Math.random() * 9_000_000));
}

function conceptFor(groupName: string): string {
  return `Cáele ${groupName}`.replace(/\s+/g, " ").trim().slice(0, 40);
}

export async function settlementView(profile: Profile, settlementId: string) {
  const settlement = await db().settlement(settlementId);
  if (!settlement) throw new AppError("No encontramos la resolución.");
  await requireMember(profile, settlement.groupId);
  await reconcileSettlement(settlement.id);
  const fresh = (await db().settlement(settlementId)) ?? settlement;
  const group = await db().group(fresh.groupId);
  const members = await db().members(fresh.groupId);
  const approvals = await db().approvals(fresh.id);
  const transfers = await db().transfers(fresh.id);
  const me = members.find((member) => member.profileId === profile.id) ?? null;
  return {
    settlement: fresh,
    group,
    members,
    approvals: approvals.map((approval) => ({
      ...approval,
      name: memberName(members, approval.memberId),
      phone10: members.find((member) => member.id === approval.memberId)?.phone10 ?? "",
      hasAccount: !!members.find((member) => member.id === approval.memberId)?.profileId,
    })),
    transfers: transfers.map((transfer) => ({
      ...transfer,
      fromName: memberName(members, transfer.debtorMemberId),
      toName: memberName(members, transfer.creditorMemberId),
      yours: me?.id === transfer.debtorMemberId || me?.id === transfer.creditorMemberId,
    })),
    yourMemberId: me?.id ?? null,
    yourApproval: approvals.find((approval) => approval.memberId === me?.id) ?? null,
    demoCents: demoChargeCents(),
    mockPey: peyMode() === "mock",
  };
}

export async function proposeSettlement(profile: Profile, groupId: string) {
  const me = await requireMember(profile, groupId);
  if (await db().openSettlement(groupId)) throw new AppError("Ya hay una resolución en curso.");
  const books = await groupBooks(groupId);
  if (books.plan.length === 0) throw new AppError("Ya están a mano. No hay nada que cobrar.");
  const now = new Date();
  const settlement: Settlement = {
    id: crypto.randomUUID(),
    groupId,
    proposedByMemberId: me.id,
    status: "proposed",
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString(),
    settledAt: null,
  };
  const involved = new Set(books.plan.flatMap((transfer) => [transfer.fromId, transfer.toId]));
  const approvals = books.members.map((member) => {
    const auto = member.id === me.id || !involved.has(member.id);
    return {
      settlementId: settlement.id,
      memberId: member.id,
      status: auto ? ("approved" as const) : ("pending" as const),
      channel: member.id === me.id ? ("web" as const) : !involved.has(member.id) ? ("auto" as const) : null,
      decidedAt: auto ? now.toISOString() : null,
      notifyStatus: null,
      notifyError: null,
    };
  });
  const transfers: Transfer[] = namedPlan(books.members, books.plan).map((transfer) => ({
    id: crypto.randomUUID(),
    settlementId: settlement.id,
    debtorMemberId: transfer.fromId,
    creditorMemberId: transfer.toId,
    amountCents: transfer.amountCents,
    chargeCents: chargeAmountCents(transfer.amountCents),
    status: "pending",
    peyTransactionId: null,
    peyCodiId: null,
    peyQrId: null,
    qrImage: null,
    qrToken: null,
    numRef: numRef(),
    bankAccountId: null,
    expiresAt: null,
    paidAt: null,
    trackingKey: null,
    failure: null,
    notifyError: null,
  }));
  await db().insertSettlement(settlement, approvals, transfers, {
    id: crypto.randomUUID(),
    groupId,
    actorMemberId: me.id,
    kind: "settlement",
    summary: `${me.displayName} propuso saldar ${books.group.name}`,
    createdAt: now.toISOString(),
  });
  for (const approval of approvals) {
    if (approval.status !== "pending") continue;
    const member = books.members.find((item) => item.id === approval.memberId);
    if (!member) continue;
    const result = await notifyProactive(
      member.phone10,
      approvalNotice({
        proposerName: me.displayName,
        groupName: books.group.name,
        balanceLine: approvalBalanceLine(member.id, transfers, books.members),
        approveUrl: `${appUrl()}/app/g/${groupId}/resolucion/${settlement.id}`,
      }),
    );
    await recordApprovalNotice(settlement.id, member.id, result);
  }
  if (approvals.every((approval) => approval.status === "approved")) await issueCharges(settlement.id);
  return settlement.id;
}

export async function approveSettlement(profile: Profile, settlementId: string, channel: "web" | "whatsapp" = "web") {
  const settlement = await mustBeProposed(settlementId);
  const me = await requireMember(profile, settlement.groupId);
  await setApproved(settlement, me.id, channel);
}

export async function approveByPhone(phone10: string, settlementId?: string) {
  const groups = await db().groupsForPhone(phone10);
  const pending: { settlement: Settlement; memberId: string; groupName: string }[] = [];
  for (const group of groups) {
    const open = await db().openSettlement(group.id);
    if (!open || open.status !== "proposed") continue;
    const members = await db().members(group.id);
    const member = members.find((item) => item.phone10 === phone10);
    if (!member) continue;
    const approvals = await db().approvals(open.id);
    const mine = approvals.find((approval) => approval.memberId === member.id);
    if (mine?.status === "pending") pending.push({ settlement: open, memberId: member.id, groupName: group.name });
  }
  const chosen = settlementId ? pending.filter((item) => item.settlement.id === settlementId) : pending;
  if (chosen.length === 0) return "No tienes una resolución esperando tu aprobación.";
  if (chosen.length > 1) {
    return `Tienes varias. Responde con el nombre del grupo:\n${chosen.map((item) => `• ${item.groupName}`).join("\n")}`;
  }
  await setApproved(chosen[0].settlement, chosen[0].memberId, "whatsapp");
  return `Listo, aprobaste saldar ${chosen[0].groupName}. En cuanto todas las personas aprueben, sale el cobro CoDi.`;
}

export async function rejectSettlement(profile: Profile, settlementId: string) {
  const settlement = await mustBeProposed(settlementId);
  const me = await requireMember(profile, settlement.groupId);
  const approvals = await db().approvals(settlement.id);
  const mine = approvals.find((approval) => approval.memberId === me.id);
  if (!mine) throw new AppError("No estás en esta resolución.");
  const now = new Date().toISOString();
  await db().setApproval({ ...mine, status: "rejected", channel: "web", decidedAt: now });
  settlement.status = "cancelled";
  await db().updateSettlement(settlement);
  await db().insertActivity({
    id: crypto.randomUUID(),
    groupId: settlement.groupId,
    actorMemberId: me.id,
    kind: "settlement_cancel",
    summary: `${me.displayName} no aprobó la resolución`,
    createdAt: now,
  });
}

export async function cancelSettlement(profile: Profile, settlementId: string) {
  const settlement = await db().settlement(settlementId);
  if (!settlement) throw new AppError("No encontramos la resolución.");
  const me = await requireMember(profile, settlement.groupId);
  if (settlement.status !== "proposed") {
    throw new AppError("Ya se mandaron los cobros. Esta resolución ya no se puede cancelar.");
  }
  settlement.status = "cancelled";
  await db().updateSettlement(settlement);
  await db().insertActivity({
    id: crypto.randomUUID(),
    groupId: settlement.groupId,
    actorMemberId: me.id,
    kind: "settlement_cancel",
    summary: `${me.displayName} canceló la resolución`,
    createdAt: new Date().toISOString(),
  });
}

export async function resendCharges(profile: Profile, settlementId: string) {
  const settlement = await db().settlement(settlementId);
  if (!settlement) throw new AppError("No encontramos la resolución.");
  await requireMember(profile, settlement.groupId);
  if (settlement.status !== "collecting") throw new AppError("Esta resolución no está cobrando.");
  await issueCharges(settlement.id, { only: ["expired", "failed", "blocked_account"] });
}

export async function simulatePayment(transferId: string) {
  if (peyMode() !== "mock") throw new AppError("Simular el pago solo existe con PEY_MODE=mock.");
  const transfer = await db().transfer(transferId);
  if (!transfer?.peyTransactionId) throw new AppError("Este cobro todavía no está en CoDi.");
  const request = signedPaymentRequest(
    {
      kind: "pn",
      transactionId: transfer.peyTransactionId,
      qrId: transfer.peyQrId,
      amountCents: transfer.chargeCents,
      bankAccountId: transfer.bankAccountId,
      trackingKey: "MOCKTRACK",
    },
    requirePeyWebhookSecret(),
  );
  const outcome = await applyWebhook(await request.text(), request.headers);
  if (outcome.status >= 400) throw new AppError("No se pudo simular el pago.");
}

export async function applyWebhook(rawBody: string, headers: Headers): Promise<{ status: number; body: unknown }> {
  let event: PeyEvent;
  try {
    event = verifyPeyWebhook(rawBody, headers);
  } catch {
    return { status: 401, body: { error: "invalid signature" } };
  }
  try {
    const result = await handlePeyEvent(event, { repo: webhookRepo(), markPaid: markTransferPaid });
    if (result !== "paid" && result !== "duplicate" && result !== "ignored" && result !== "account_active") {
      console.warn(`[pey] aviso ${event.webhookId} sin aplicar: ${result}`);
    }
    return { status: 200, body: { result } };
  } catch (error) {
    console.error(`[pey] error al procesar ${event.webhookId}`, error);
    return { status: 500, body: { error: "processing failed" } };
  }
}

export async function markTransferPaid(
  transferId: string,
  info: { transactionId?: string; amountCents?: number; trackingKey?: string },
): Promise<"paid" | "already_paid"> {
  const transfer = await db().transfer(transferId);
  if (!transfer) throw new Error("No encontramos el cobro.");
  if (transfer.status === "paid") return "already_paid";
  const now = new Date().toISOString();
  transfer.status = "paid";
  transfer.paidAt = now;
  if (info.trackingKey) transfer.trackingKey = info.trackingKey;
  if (info.transactionId && !transfer.peyTransactionId) transfer.peyTransactionId = info.transactionId;
  transfer.failure = null;
  await db().updateTransfer(transfer);
  const settlement = await db().settlement(transfer.settlementId);
  const members = settlement ? await db().members(settlement.groupId) : [];
  const group = settlement ? await db().group(settlement.groupId) : null;
  const debtor = members.find((member) => member.id === transfer.debtorMemberId);
  const creditor = members.find((member) => member.id === transfer.creditorMemberId);
  if (creditor && debtor && group) {
    const result = await notifyProactive(
      creditor.phone10,
      paymentNotice({
        debtorName: debtor.displayName,
        amount: formatMXN(transfer.amountCents),
        groupName: group.name,
        reference: transfer.trackingKey ? `Clave de rastreo ${transfer.trackingKey}.` : "Sin clave de rastreo.",
      }),
    );
    if (!result.ok) await recordTransferNotice(transfer.id, result);
  }
  if (settlement) {
    await db().insertActivity({
      id: crypto.randomUUID(),
      groupId: settlement.groupId,
      actorMemberId: transfer.debtorMemberId,
      kind: "payment",
      summary: `${debtor?.displayName ?? "Alguien"} pagó ${formatMXN(transfer.amountCents)} a ${creditor?.displayName ?? "alguien"}`,
      createdAt: now,
    });
    await maybeFinish(settlement.id);
  }
  return "paid";
}

export async function reconcileSettlement(settlementId: string) {
  const transfers = await db().transfers(settlementId);
  for (const transfer of transfers) {
    if (transfer.status !== "sent") continue;
    if (peyMode() === "live" && transfer.peyTransactionId) {
      try {
        const transaction = await getTransaction(transfer.peyTransactionId);
        if (transaction.status === "PAID") {
          await markTransferPaid(transfer.id, {
            transactionId: transaction.id,
            amountCents: transaction.amountCents,
            trackingKey: transaction.trackingKey ?? undefined,
          });
          continue;
        }
      } catch (error) {
        console.error("[pey] no se pudo conciliar", transfer.id, error);
        continue;
      }
    }
    if (transfer.expiresAt && new Date(transfer.expiresAt).getTime() < Date.now()) {
      transfer.status = "expired";
      transfer.failure = "El cobro CoDi venció sin pagarse. Puedes reenviarlo.";
      await db().updateTransfer(transfer);
    }
  }
}

async function mustBeProposed(settlementId: string): Promise<Settlement> {
  const settlement = await db().settlement(settlementId);
  if (!settlement) throw new AppError("No encontramos la resolución.");
  if (settlement.status !== "proposed") throw new AppError("Esta resolución ya no está esperando aprobaciones.");
  if (new Date(settlement.expiresAt).getTime() < Date.now()) {
    settlement.status = "expired";
    await db().updateSettlement(settlement);
    throw new AppError("La resolución venció. Propón otra.");
  }
  return settlement;
}

async function setApproved(settlement: Settlement, memberId: string, channel: "web" | "whatsapp") {
  const approvals = await db().approvals(settlement.id);
  const mine = approvals.find((approval) => approval.memberId === memberId);
  if (!mine) throw new AppError("No estás en esta resolución.");
  if (mine.status === "approved") return;
  const now = new Date().toISOString();
  await db().setApproval({ ...mine, status: "approved", channel, decidedAt: now });
  const next = await db().approvals(settlement.id);
  if (next.every((approval) => approval.status === "approved")) await issueCharges(settlement.id);
}

async function issueCharges(settlementId: string, options?: { only?: Transfer["status"][] }) {
  const settlement = await db().settlement(settlementId);
  if (!settlement || settlement.status === "cancelled" || settlement.status === "settled") return;
  if (settlement.status === "proposed") {
    settlement.status = "collecting";
    await db().updateSettlement(settlement);
  }
  const group = await db().group(settlement.groupId);
  const members = await db().members(settlement.groupId);
  if (!group) return;
  for (const transfer of await db().transfers(settlementId)) {
    if (transfer.status === "paid" || transfer.status === "sent") continue;
    if (options?.only && !options.only.includes(transfer.status)) continue;
    await sendCharge(transfer, group, members);
  }
  await maybeFinish(settlementId);
}

async function sendCharge(transfer: Transfer, group: Group, members: Member[]) {
  const creditor = members.find((member) => member.id === transfer.creditorMemberId);
  const debtor = members.find((member) => member.id === transfer.debtorMemberId);
  if (!creditor || !debtor) return;
  const creditorProfile = creditor.profileId ? await db().profile(creditor.profileId) : null;
  if (!creditorProfile || creditorProfile.codiStatus !== "active" || !creditorProfile.peyBankAccountId) {
    transfer.status = "blocked_account";
    transfer.failure = "Falta una CLABE activa de quien recibe.";
    await db().updateTransfer(transfer);
    const result = await notifyProactive(
      creditor.phone10,
      reminderNotice({
        groupName: group.name,
        detail: `${debtor.displayName} te debe ${formatMXN(transfer.amountCents)}, pero el cobro CoDi no sale hasta que registres tu CLABE. El dinero cae directo en esa cuenta, no en la de la app.`,
        link: `${appUrl()}/app/cuenta`,
      }),
    );
    await recordTransferNotice(transfer.id, result);
    return;
  }
  const metadata = { transferId: transfer.id, settlementId: transfer.settlementId };
  const params = {
    amountCents: transfer.chargeCents,
    concept: conceptFor(group.name),
    numRef: transfer.numRef,
    metadata,
    bankAccountId: creditorProfile.peyBankAccountId,
  };
  try {
    const push = await createPush({ ...params, phone10: debtor.phone10 });
    transfer.peyTransactionId = push.transactionId;
    transfer.peyCodiId = push.codiId;
    transfer.bankAccountId = creditorProfile.peyBankAccountId;
    transfer.status = "sent";
    transfer.expiresAt = new Date(Date.now() + CHARGE_TTL_SECONDS * 1000).toISOString();
    transfer.failure = null;
    await db().updateTransfer(transfer);
  } catch (error) {
    transfer.status = "failed";
    transfer.failure = error instanceof Error ? error.message : "pey no creó el cobro";
    await db().updateTransfer(transfer);
    console.error("[pey] push", transfer.failure);
    return;
  }
  try {
    const qr = await createQr(params);
    transfer.peyQrId = qr.qrId;
    transfer.qrToken = crypto.randomUUID().replace(/-/g, "");
    if (qr.qrImageBase64) transfer.qrImage = qr.qrImageBase64;
    else if (qr.qrString && qr.qrString !== "mock-codi-qr") {
      const dataUrl = await QRCode.toDataURL(qr.qrString, { errorCorrectionLevel: "M", margin: 2, width: 360 });
      transfer.qrImage = dataUrl.replace(/^data:image\/png;base64,/, "");
    }
    await db().updateTransfer(transfer);
  } catch (error) {
    console.error("[pey] qr", error);
  }
  const demo = demoChargeCents();
  const note =
    demo !== null && demo !== transfer.amountCents
      ? `En esta demo el cobro CoDi es de ${formatMXN(demo)}. La deuda del grupo sigue siendo ${formatMXN(transfer.amountCents)}.`
      : "El cobro CoDi es por ese monto.";
  const qrLink = transfer.qrToken
    ? `${appUrl()}/api/cobros/${transfer.id}/qr?t=${transfer.qrToken}`
    : `${appUrl()}/app/g/${group.id}/resolucion/${transfer.settlementId}`;
  const result = await notifyProactive(
    debtor.phone10,
    chargeNotice({
      groupName: group.name,
      amount: formatMXN(transfer.amountCents),
      creditorName: creditor.displayName,
      note,
      qrUrl: qrLink,
    }),
  );
  await recordTransferNotice(transfer.id, result);
}

async function maybeFinish(settlementId: string) {
  const settlement = await db().settlement(settlementId);
  if (!settlement || settlement.status === "settled" || settlement.status === "cancelled") return;
  const transfers = await db().transfers(settlementId);
  if (transfers.length === 0 || transfers.every((transfer) => transfer.status === "paid")) {
    settlement.status = "settled";
    settlement.settledAt = new Date().toISOString();
    await db().updateSettlement(settlement);
    const members = await db().members(settlement.groupId);
    const group = await db().group(settlement.groupId);
    await db().insertActivity({
      id: crypto.randomUUID(),
      groupId: settlement.groupId,
      actorMemberId: null,
      kind: "settled",
      summary: `${group?.name ?? "El grupo"} quedó saldado`,
      createdAt: settlement.settledAt,
    });
    for (const member of members) {
      await notifyProactive(
        member.phone10,
        settledNotice({
          groupName: group?.name ?? "El grupo",
          detail: "Todos los cobros CoDi quedaron pagados.",
        }),
      );
    }
  }
}

function approvalBalanceLine(memberId: string, transfers: Transfer[], members: Member[]): string {
  const parts = transfers
    .filter((transfer) => transfer.debtorMemberId === memberId || transfer.creditorMemberId === memberId)
    .map((transfer) => {
      if (transfer.debtorMemberId === memberId) {
        return `Le debes ${formatMXN(transfer.amountCents)} a ${memberName(members, transfer.creditorMemberId)}.`;
      }
      return `${memberName(members, transfer.debtorMemberId)} te debe ${formatMXN(transfer.amountCents)}.`;
    });
  return parts.length > 0 ? parts.join(" ") : "En esta resolución no tienes un cobro directo.";
}

async function recordApprovalNotice(settlementId: string, memberId: string, result: NotifyResult) {
  try {
    await db().setApprovalNotice(settlementId, memberId, result.ok ? result.channel : "failed", result.error);
  } catch (error) {
    console.error("[whatsapp] no se guardó el aviso de la aprobación", memberId, error);
  }
}

async function recordTransferNotice(transferId: string, result: NotifyResult) {
  try {
    await db().setTransferNotice(transferId, result.ok ? null : result.error);
  } catch (error) {
    console.error("[whatsapp] no se guardó el aviso del cobro", transferId, error);
  }
}

function webhookRepo(): WebhookRepo {
  return {
    async recordEvent(event) {
      return db().recordEvent({
        webhookId: event.webhookId,
        type: event.type,
        payload: event.raw,
        note: null,
        processedAt: null,
        createdAt: new Date().toISOString(),
      });
    },
    forgetEvent: (webhookId) => db().forgetEvent(webhookId),
    noteEvent: (webhookId, note) => db().noteEvent(webhookId, note),
    async findByTransaction(transactionId) {
      const transfer = await db().transferByTransaction(transactionId);
      return transfer ? { id: transfer.id, status: transfer.status, chargeCents: transfer.chargeCents } : null;
    },
    async findByQr(qrId) {
      const transfer = await db().transferByQr(qrId);
      return transfer ? { id: transfer.id, status: transfer.status, chargeCents: transfer.chargeCents } : null;
    },
    async findByTransfer(transferId) {
      const transfer = await db().transfer(transferId);
      return transfer ? { id: transfer.id, status: transfer.status, chargeCents: transfer.chargeCents } : null;
    },
    async markBankActive(bankAccountId) {
      const profile = await db().profileByBank(bankAccountId);
      if (!profile) return;
      await db().updateProfile(profile.id, { codiStatus: "active", codiError: null });
    },
  };
}
