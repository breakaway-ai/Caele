import { chargeAmountCents, demoChargeCents, peyMode, peyWebhookSecret, requirePeyWebhookSecret } from "@/lib/env";
import type { Payment, Person, Profile } from "@/lib/data/types";
import { buildConcept, buildNumRef } from "@/lib/domain/concept";
import { formatMXN } from "@/lib/domain/money";
import { CHARGE_TTL_SECONDS, createPush, createQr, getQrTransactions, getTransaction, PeyError } from "@/lib/pey/client";
import { decodeQrPng, renderCodiQr } from "@/lib/pey/qr-image";
import { signedPaymentRequest } from "@/lib/pey/sign";
import { handlePeyEvent, verifyPeyWebhook, type PeyEvent, type WebhookCharge, type WebhookRepo } from "@/lib/pey/webhook";
import { AppError, db, requireGroupAccess } from "./common";
import { edgeAmount, ledger } from "./ledger";
import { loadPerson } from "./people";

const LOOKUP_GRACE_MS = 60 * 60 * 1000;

/** A bank id minted in mock mode is not a pey account. Live charges must not use it. */
export function chargeableBankAccountId(id: string | null | undefined): string | null {
  if (!id) return null;
  if (peyMode() === "live" && id.startsWith("mock_")) return null;
  return id;
}

export type CodiBlock = "ready" | "missing" | "validating" | "error";

/** CoDi only leaves the app when the receiver's own CLABE is ACTIVE at pey. */
export function codiBlock(profile: { codiStatus: Profile["codiStatus"]; peyBankAccountId: string | null } | null): CodiBlock {
  if (chargeableBankAccountId(profile?.codiStatus === "active" ? profile.peyBankAccountId : null)) return "ready";
  if (!profile?.peyBankAccountId || profile.codiStatus === "none") return "missing";
  if (peyMode() === "live" && profile.peyBankAccountId.startsWith("mock_")) return "missing";
  if (profile.codiStatus === "error") return "error";
  if (profile.codiStatus === "pending" || profile.codiStatus === "processing") return "validating";
  return "missing";
}

export function codiBlockNote(name: string, block: CodiBlock): string | null {
  const who = name.trim().split(/\s+/)[0] || name;
  if (block === "ready") return null;
  if (block === "validating") {
    return `${who} todavía no puede recibir CoDi: su CLABE está en validación con Banxico (hasta 5 días hábiles).`;
  }
  if (block === "error") return `${who} todavía no puede recibir CoDi. Pídele que revise su CLABE y la registre otra vez.`;
  return `${who} aún no registra su CLABE.`;
}

export async function debtInContext(groupId: string | null, fromId: string, toId: string) {
  const { plan } = await loadLedger(groupId, [fromId, toId]);
  return edgeAmount(plan, fromId, toId);
}

async function loadLedger(groupId: string | null, focus: string[]) {
  if (groupId) {
    const [group, members, expenses] = await Promise.all([
      db().group(groupId),
      db().members(groupId),
      db().expensesInGroups([groupId]),
    ]);
    if (!group) throw new AppError("No encontramos el grupo.");
    const ids = expenses.map((expense) => expense.id);
    const [payers, shares, payments] = await Promise.all([
      db().payersFor(ids),
      db().sharesFor(ids),
      db().paymentsForGroups([groupId]),
    ]);
    return {
      group,
      ...ledger({
        partyIds: members.map((member) => member.personId),
        expenses,
        payers,
        shares,
        payments,
        simplify: group.simplifyDebts,
      }),
    };
  }
  const lists = await Promise.all(focus.map((id) => db().expensesLooseFor(id)));
  const expenses = [...new Map(lists.flat().map((expense) => [expense.id, expense])).values()];
  const ids = expenses.map((expense) => expense.id);
  const [payers, shares] = await Promise.all([db().payersFor(ids), db().sharesFor(ids)]);
  const partyIds = [
    ...new Set([...focus, ...payers.map((payer) => payer.personId), ...shares.map((share) => share.personId)]),
  ];
  const paymentLists = await Promise.all(partyIds.map((id) => db().paymentsLooseFor(id)));
  const payments = [...new Map(paymentLists.flat().map((payment) => [payment.id, payment])).values()];
  return { group: null, ...ledger({ partyIds, expenses, payers, shares, payments, simplify: true }) };
}

type SettleInput = {
  groupId: string | null;
  debtorPersonId: string;
  creditorPersonId: string;
  amountCents: number;
  intent: "pay" | "request";
};

async function assertParties(profile: Profile, input: SettleInput) {
  const me = await loadPerson(profile);
  if (input.groupId) await requireGroupAccess(profile, input.groupId);
  else if (me.id !== input.debtorPersonId && me.id !== input.creditorPersonId) {
    throw new AppError("Este pago no es tuyo.");
  }
  if (input.intent === "pay" && me.id !== input.debtorPersonId) throw new AppError("Solo quien debe puede pagar con CoDi.");
  if (input.intent === "request" && me.id !== input.creditorPersonId) {
    throw new AppError("Solo quien va a recibir puede cobrar con CoDi.");
  }
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) throw new AppError("El monto tiene que ser mayor a cero.");
  const owed = await debtInContext(input.groupId, input.debtorPersonId, input.creditorPersonId);
  if (input.amountCents > owed) throw new AppError(`Te pasas por ${formatMXN(input.amountCents - owed)}.`);
  return me;
}

export async function startCodi(profile: Profile, input: SettleInput) {
  await assertParties(profile, input);
  const [creditor, debtor] = await Promise.all([mustPerson(input.creditorPersonId), mustPerson(input.debtorPersonId)]);
  const [creditorProfile, debtorProfile, group, open] = await Promise.all([
    creditor.profileId ? db().profile(creditor.profileId) : Promise.resolve(null),
    debtor.profileId ? db().profile(debtor.profileId) : Promise.resolve(null),
    input.groupId ? db().group(input.groupId) : Promise.resolve(null),
    findOpen(input),
  ]);
  const block = codiBlock(creditorProfile);
  const ownClabe = block === "ready" ? chargeableBankAccountId(creditorProfile?.peyBankAccountId) : null;
  if (!ownClabe) {
    throw new AppError(codiBlockNote(creditor.displayName, block) ?? "No se puede cobrar con CoDi.");
  }
  if (open && open.bankAccountId) return open.id;

  const phone = debtorProfile?.phone10 ?? debtor.phone10;
  const now = new Date();
  const chargeCents = chargeAmountCents(input.amountCents);
  const payment: Payment = {
    id: crypto.randomUUID(),
    groupId: input.groupId,
    debtorPersonId: debtor.id,
    creditorPersonId: creditor.id,
    amountCents: input.amountCents,
    chargeCents,
    method: "codi",
    intent: input.intent,
    status: "pending",
    createdBy: profile.id,
    peyTransactionId: null,
    peyCodiId: null,
    peyQrId: null,
    qrImage: null,
    qrString: null,
    numRef: buildNumRef(),
    bankAccountId: ownClabe,
    expiresAt: null,
    paidAt: null,
    trackingKey: null,
    failure: null,
    createdAt: now.toISOString(),
  };
  await db().insertPayment(payment);

  const concept = buildConcept(group?.name ?? creditor.displayName);
  const metadata = { paymentId: payment.id };
  const charge = {
    amountCents: chargeCents,
    concept,
    numRef: payment.numRef,
    metadata,
    bankAccountId: ownClabe,
  };

  try {
    if (!phone) {
      payment.failure = "Sin celular de 10 dígitos: no salió la notificación. El QR sí sirve.";
    } else {
      const push = await createPush({ ...charge, phone10: phone });
      payment.peyTransactionId = push.transactionId;
      payment.peyCodiId = push.codiId;
      await db().updatePayment(payment);
    }
    try {
      const qr = await createQr(charge);
      payment.peyQrId = qr.qrId;
      payment.qrString = qr.qrString;
      const png = (await renderCodiQr(qr.qrString)) ?? decodeQrPng(qr.qrImageBase64);
      payment.qrImage = png ? png.toString("base64") : null;
      await db().updatePayment(payment);
    } catch (error) {
      if (!payment.peyTransactionId) throw error;
      payment.failure = error instanceof PeyError ? error.message : "El QR no se pudo generar. La notificación sí salió.";
    }
    if (!payment.peyTransactionId && !payment.qrImage && !payment.peyQrId) {
      throw new PeyError(502, "NO_CHARGE", "Tu banco no generó ni la notificación ni el QR.");
    }
    payment.status = "sent";
    payment.expiresAt = new Date(now.getTime() + CHARGE_TTL_SECONDS * 1000).toISOString();
    await db().updatePayment(payment);
    return payment.id;
  } catch (error) {
    payment.status = "failed";
    payment.failure = error instanceof PeyError ? error.message : "No se pudo crear el cobro CoDi.";
    await db().updatePayment(payment);
    if (error instanceof PeyError) {
      console.error(`[pey] cobro ${payment.id} rechazado: ${error.status} ${error.type}: ${error.message}`);
    }
    throw new AppError(payment.failure);
  }
}

export async function recordCash(profile: Profile, input: Omit<SettleInput, "intent">) {
  const me = await loadPerson(profile);
  if (input.groupId) await requireGroupAccess(profile, input.groupId);
  else if (me.id !== input.debtorPersonId && me.id !== input.creditorPersonId) {
    throw new AppError("Este pago no es tuyo.");
  }
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) throw new AppError("El monto tiene que ser mayor a cero.");
  const owed = await debtInContext(input.groupId, input.debtorPersonId, input.creditorPersonId);
  if (input.amountCents > owed) throw new AppError(`Te pasas por ${formatMXN(input.amountCents - owed)}.`);
  const [debtor, creditor] = await Promise.all([mustPerson(input.debtorPersonId), mustPerson(input.creditorPersonId)]);
  const now = new Date().toISOString();
  const payment: Payment = {
    id: crypto.randomUUID(),
    groupId: input.groupId,
    debtorPersonId: debtor.id,
    creditorPersonId: creditor.id,
    amountCents: input.amountCents,
    chargeCents: input.amountCents,
    method: "cash",
    intent: "pay",
    status: "paid",
    createdBy: profile.id,
    peyTransactionId: null,
    peyCodiId: null,
    peyQrId: null,
    qrImage: null,
    qrString: null,
    numRef: buildNumRef(),
    bankAccountId: null,
    expiresAt: null,
    paidAt: now,
    trackingKey: null,
    failure: null,
    createdAt: now,
  };
  await Promise.all([
    db().insertPayment(payment),
    db().insertActivity({
      id: crypto.randomUUID(),
      groupId: input.groupId,
      actorPersonId: me.id,
      kind: "cash",
      summary: `${debtor.displayName} le pagó ${formatMXN(input.amountCents)} a ${creditor.displayName} en efectivo`,
      visiblePersonIds: [debtor.id, creditor.id],
      createdAt: now,
    }),
  ]);
  return payment.id;
}

async function findOpen(input: SettleInput) {
  const payments = input.groupId
    ? await db().paymentsForGroups([input.groupId])
    : await db().paymentsLooseFor(input.debtorPersonId);
  const now = Date.now();
  return (
    payments.find(
      (payment) =>
        payment.method === "codi" &&
        payment.status === "sent" &&
        payment.debtorPersonId === input.debtorPersonId &&
        payment.creditorPersonId === input.creditorPersonId &&
        payment.amountCents === input.amountCents &&
        payment.groupId === input.groupId &&
        (!payment.expiresAt || new Date(payment.expiresAt).getTime() > now),
    ) ?? null
  );
}

async function mustPerson(id: string): Promise<Person> {
  const person = await db().person(id);
  if (!person) throw new AppError("No encontramos a esa persona.");
  return person;
}

export async function paymentView(profile: Profile, paymentId: string) {
  let payment = await db().payment(paymentId);
  if (!payment) throw new AppError("No encontramos el pago.");
  await assertCanSee(profile, payment);
  payment = await reconcile(payment);
  const [debtor, creditor, me, leftCents] = await Promise.all([
    mustPerson(payment.debtorPersonId),
    mustPerson(payment.creditorPersonId),
    loadPerson(profile),
    payment.status === "paid"
      ? debtInContext(payment.groupId, payment.debtorPersonId, payment.creditorPersonId)
      : Promise.resolve(null),
  ]);
  return {
    payment,
    debtor,
    creditor,
    mine: me.id === debtor.id || me.id === creditor.id,
    youPay: me.id === debtor.id,
    youReceive: me.id === creditor.id,
    leftCents,
    demoCents: demoChargeCents(),
    mockPey: peyMode() === "mock",
  };
}

async function assertCanSee(profile: Profile, payment: Payment) {
  const me = await loadPerson(profile);
  if (me.id === payment.debtorPersonId || me.id === payment.creditorPersonId) return;
  if (payment.groupId) {
    await requireGroupAccess(profile, payment.groupId);
    return;
  }
  throw new AppError("No puedes ver este pago.");
}

async function lookupPaid(payment: Payment): Promise<{ transactionId?: string; amountCents?: number; trackingKey?: string } | null> {
  if (payment.peyTransactionId && !payment.peyTransactionId.startsWith("mock_")) {
    const tx = await getTransaction(payment.peyTransactionId);
    if (tx.status === "PAID") {
      return { transactionId: tx.id, amountCents: tx.amountCents, trackingKey: tx.trackingKey ?? undefined };
    }
  }
  if (payment.peyQrId && !payment.peyQrId.startsWith("mock_")) {
    const paid = (await getQrTransactions(payment.peyQrId)).find((item) => item.status === "PAID");
    if (paid) return { transactionId: paid.id, amountCents: paid.amountCents, trackingKey: paid.trackingKey ?? undefined };
  }
  return null;
}

/** Asks pey about every open CoDi charge. Push and QR are both checked. */
export async function reconcileSent(payments: Payment[]): Promise<Payment[]> {
  return Promise.all(payments.map((payment) => reconcile(payment).catch(() => payment)));
}

async function reconcile(payment: Payment): Promise<Payment> {
  if (payment.method !== "codi" || payment.status !== "sent") return payment;
  const expired = payment.expiresAt !== null && new Date(payment.expiresAt).getTime() <= Date.now();
  if (peyMode() === "live") {
    try {
      const paid = await lookupPaid(payment);
      if (paid) {
        await markPaid(payment.id, paid);
        return (await db().payment(payment.id)) ?? payment;
      }
      if (!expired) return payment;
    } catch (error) {
      console.error(`[pey] no se pudo consultar ${payment.id}`, error);
      if (!expired || Date.now() - new Date(payment.expiresAt ?? 0).getTime() < LOOKUP_GRACE_MS) return payment;
    }
  }
  if (!expired) return payment;
  payment.status = "expired";
  payment.failure = "El cobro CoDi venció a los 6 minutos. Puedes generar otro.";
  await db().updatePayment(payment);
  return payment;
}

export async function markPaid(
  paymentId: string,
  info: { transactionId?: string; amountCents?: number; trackingKey?: string },
): Promise<"paid" | "already_paid"> {
  const payment = await db().payment(paymentId);
  if (!payment) throw new Error(`Pago ${paymentId} no existe`);
  if (payment.status === "paid") return "already_paid";
  payment.status = "paid";
  payment.paidAt = new Date().toISOString();
  if (info.transactionId) payment.peyTransactionId = info.transactionId;
  if (info.trackingKey) payment.trackingKey = info.trackingKey;
  await db().updatePayment(payment);
  const [debtor, creditor] = await Promise.all([db().person(payment.debtorPersonId), db().person(payment.creditorPersonId)]);
  await db().insertActivity({
    id: crypto.randomUUID(),
    groupId: payment.groupId,
    actorPersonId: payment.debtorPersonId,
    kind: "paid",
    summary: `${debtor?.displayName ?? "Alguien"} le pagó ${formatMXN(payment.amountCents)} a ${creditor?.displayName ?? "alguien"} con CoDi`,
    visiblePersonIds: [payment.debtorPersonId, payment.creditorPersonId],
    createdAt: payment.paidAt,
  });
  return "paid";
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
      const payment = await db().paymentByTransaction(transactionId);
      return payment ? asCharge(payment) : null;
    },
    async findByQr(qrId) {
      const payment = await db().paymentByQr(qrId);
      return payment ? asCharge(payment) : null;
    },
    async findByTransfer(transferId) {
      const payment = await db().payment(transferId);
      return payment ? asCharge(payment) : null;
    },
    async markBankActive(bankAccountId) {
      const profile = await db().profileByBank(bankAccountId);
      if (!profile) return;
      await db().updateProfile(profile.id, { codiStatus: "active", codiError: null });
    },
  };
}

function asCharge(payment: Payment): WebhookCharge {
  return { id: payment.id, status: payment.status, chargeCents: payment.chargeCents };
}

export async function applyWebhook(raw: string, headers: Headers): Promise<{ status: number; body: { result?: string; error?: string } }> {
  const secret = peyWebhookSecret();
  if (!secret) return { status: 200, body: { result: "ignored" } };
  let event: PeyEvent;
  try {
    event = verifyPeyWebhook(raw, headers, secret);
  } catch {
    return { status: 401, body: { error: "invalid signature" } };
  }
  try {
    const result = await handlePeyEvent(event, {
      repo: webhookRepo(),
      markPaid: (id, info) => markPaid(id, info),
    });
    if (result !== "paid" && result !== "duplicate" && result !== "ignored" && result !== "account_active") {
      console.warn(`[pey] aviso ${event.webhookId} sin aplicar: ${result}`);
    }
    return { status: 200, body: { result } };
  } catch (error) {
    console.error(`[pey] error al procesar el aviso ${event.webhookId}`, error);
    return { status: 500, body: { error: "processing failed" } };
  }
}

export async function simulatePaymentFor(profile: Profile, paymentId: string) {
  if (peyMode() !== "mock") throw new AppError("La simulación solo existe cuando PEY_MODE=mock.");
  const payment = await db().payment(paymentId);
  if (!payment || payment.method !== "codi") throw new AppError("No hay un cobro CoDi.");
  const me = await loadPerson(profile);
  if (me.id !== payment.debtorPersonId && me.id !== payment.creditorPersonId) {
    throw new AppError("Solo quien paga o quien cobra puede simular este pago.");
  }
  await simulatePayment(paymentId);
}

export async function simulatePayment(paymentId: string) {
  if (peyMode() !== "mock") throw new AppError("La simulación solo existe cuando PEY_MODE=mock.");
  const payment = await db().payment(paymentId);
  if (!payment || payment.method !== "codi") throw new AppError("No hay un cobro CoDi.");
  if (payment.status === "paid") return;
  const kind = payment.peyTransactionId ? "pn" : "qr";
  const request = signedPaymentRequest(
    {
      kind,
      transactionId: payment.peyTransactionId,
      qrId: payment.peyQrId,
      amountCents: payment.chargeCents,
      bankAccountId: payment.bankAccountId,
      paymentId: payment.id,
    },
    requirePeyWebhookSecret(),
  );
  const outcome = await applyWebhook(await request.text(), request.headers);
  if (outcome.status >= 400) throw new AppError("No se pudo simular el pago.");
}
