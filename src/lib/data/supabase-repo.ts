import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { requireSupabase } from "@/lib/env";
import type {
  Activity,
  Approval,
  BotDraft,
  BotMessage,
  Expense,
  Group,
  Member,
  PeyEvent,
  Profile,
  Repo,
  Settlement,
  Share,
  StoredProfile,
  Transfer,
} from "./types";

type Row = Record<string, unknown>;

function client(): SupabaseClient {
  const { url, serviceRoleKey } = requireSupabase();
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function rows<T>(query: PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
}

async function maybe<T>(query: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T | null> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

async function ok(query: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await query;
  if (error) throw new Error(error.message);
}

const profileFrom = (row: Row): Profile => ({
  id: String(row.id),
  displayName: String(row.display_name),
  phone10: String(row.phone10),
  accountHolderName: (row.account_holder_name as string | null) ?? null,
  clabeLast4: (row.clabe_last4 as string | null) ?? null,
  peyBankAccountId: (row.pey_bank_account_id as string | null) ?? null,
  codiStatus: row.codi_status as Profile["codiStatus"],
  codiError: (row.codi_error as string | null) ?? null,
  createdAt: String(row.created_at),
});

const groupFrom = (row: Row): Group => ({
  id: String(row.id),
  name: String(row.name),
  emoji: String(row.emoji),
  createdBy: String(row.created_by),
  createdAt: String(row.created_at),
});

const memberFrom = (row: Row): Member => ({
  id: String(row.id),
  groupId: String(row.group_id),
  profileId: (row.profile_id as string | null) ?? null,
  displayName: String(row.display_name),
  phone10: String(row.phone10),
  role: row.role as Member["role"],
  createdAt: String(row.created_at),
});

const expenseFrom = (row: Row): Expense => ({
  id: String(row.id),
  groupId: String(row.group_id),
  payerMemberId: String(row.payer_member_id),
  amountCents: Number(row.amount_cents),
  description: String(row.description),
  category: String(row.category),
  spentOn: String(row.spent_on),
  splitMode: row.split_mode as Expense["splitMode"],
  createdBy: (row.created_by as string | null) ?? null,
  createdAt: String(row.created_at),
  updatedAt: String(row.updated_at),
  deletedAt: (row.deleted_at as string | null) ?? null,
});

const shareFrom = (row: Row): Share => ({
  id: String(row.id),
  expenseId: String(row.expense_id),
  memberId: String(row.member_id),
  amountCents: Number(row.amount_cents),
  exactCents: (row.exact_cents as number | null) ?? null,
  percentBps: (row.percent_bps as number | null) ?? null,
  shareUnits: (row.share_units as number | null) ?? null,
});

const activityFrom = (row: Row): Activity => ({
  id: String(row.id),
  groupId: String(row.group_id),
  actorMemberId: (row.actor_member_id as string | null) ?? null,
  kind: String(row.kind),
  summary: String(row.summary),
  createdAt: String(row.created_at),
});

const settlementFrom = (row: Row): Settlement => ({
  id: String(row.id),
  groupId: String(row.group_id),
  proposedByMemberId: String(row.proposed_by_member_id),
  status: row.status as Settlement["status"],
  createdAt: String(row.created_at),
  expiresAt: String(row.expires_at),
  settledAt: (row.settled_at as string | null) ?? null,
});

const approvalFrom = (row: Row): Approval => ({
  settlementId: String(row.settlement_id),
  memberId: String(row.member_id),
  status: row.status as Approval["status"],
  channel: (row.channel as Approval["channel"]) ?? null,
  decidedAt: (row.decided_at as string | null) ?? null,
  notifyStatus: (row.notify_status as Approval["notifyStatus"]) ?? null,
  notifyError: (row.notify_error as string | null) ?? null,
});

const transferFrom = (row: Row): Transfer => ({
  id: String(row.id),
  settlementId: String(row.settlement_id),
  debtorMemberId: String(row.debtor_member_id),
  creditorMemberId: String(row.creditor_member_id),
  amountCents: Number(row.amount_cents),
  chargeCents: Number(row.charge_cents),
  status: row.status as Transfer["status"],
  peyTransactionId: (row.pey_transaction_id as string | null) ?? null,
  peyCodiId: (row.pey_codi_id as string | null) ?? null,
  peyQrId: (row.pey_qr_id as string | null) ?? null,
  qrImage: (row.qr_image as string | null) ?? null,
  qrToken: (row.qr_token as string | null) ?? null,
  numRef: String(row.num_ref),
  bankAccountId: (row.bank_account_id as string | null) ?? null,
  expiresAt: (row.expires_at as string | null) ?? null,
  paidAt: (row.paid_at as string | null) ?? null,
  trackingKey: (row.tracking_key as string | null) ?? null,
  failure: (row.failure as string | null) ?? null,
  notifyError: (row.notify_error as string | null) ?? null,
});

const draftFrom = (row: Row): BotDraft => {
  const payload = row.payload as Omit<BotDraft, "phone10">;
  return { phone10: String(row.phone10), ...payload };
};

export class SupabaseRepo implements Repo {
  private db = client();

  async profile(id: string) {
    const row = await maybe<Row>(this.db.from("profiles").select("*").eq("id", id).maybeSingle());
    return row ? profileFrom(row) : null;
  }

  async profileByPhone(phone10: string) {
    const row = await maybe<Row>(this.db.from("profiles").select("*").eq("phone10", phone10).maybeSingle());
    return row ? profileFrom(row) : null;
  }

  async profileByBank(peyBankAccountId: string) {
    const row = await maybe<Row>(
      this.db.from("profiles").select("*").eq("pey_bank_account_id", peyBankAccountId).maybeSingle(),
    );
    return row ? profileFrom(row) : null;
  }

  async verifyPassword() {
    // Supabase Auth owns the password. The mock repository is the one that checks a hash.
    return null;
  }

  async insertProfile(profile: StoredProfile) {
    await ok(
      this.db.from("profiles").insert({
        id: profile.id,
        display_name: profile.displayName,
        phone10: profile.phone10,
        account_holder_name: profile.accountHolderName,
        clabe_last4: profile.clabeLast4,
        pey_bank_account_id: profile.peyBankAccountId,
        codi_status: profile.codiStatus,
        codi_error: profile.codiError,
      }),
    );
  }

  async updateProfile(id: string, patch: Partial<Profile>) {
    const column: Record<string, unknown> = {};
    if (patch.displayName !== undefined) column.display_name = patch.displayName;
    if (patch.phone10 !== undefined) column.phone10 = patch.phone10;
    if (patch.accountHolderName !== undefined) column.account_holder_name = patch.accountHolderName;
    if (patch.clabeLast4 !== undefined) column.clabe_last4 = patch.clabeLast4;
    if (patch.peyBankAccountId !== undefined) column.pey_bank_account_id = patch.peyBankAccountId;
    if (patch.codiStatus !== undefined) column.codi_status = patch.codiStatus;
    if (patch.codiError !== undefined) column.codi_error = patch.codiError;
    await ok(this.db.from("profiles").update(column).eq("id", id));
  }

  async linkMembers(profileId: string, phone10: string) {
    await ok(this.db.from("members").update({ profile_id: profileId }).eq("phone10", phone10).is("profile_id", null));
  }

  async group(id: string) {
    const row = await maybe<Row>(this.db.from("groups").select("*").eq("id", id).maybeSingle());
    return row ? groupFrom(row) : null;
  }

  async groupsForProfile(profileId: string) {
    const memberships = await rows<Row>(this.db.from("members").select("group_id").eq("profile_id", profileId));
    const ids = memberships.map((m) => String(m.group_id));
    if (ids.length === 0) return [];
    return (await rows<Row>(this.db.from("groups").select("*").in("id", ids))).map(groupFrom);
  }

  async groupsForPhone(phone10: string) {
    const memberships = await rows<Row>(this.db.from("members").select("group_id").eq("phone10", phone10));
    const ids = memberships.map((m) => String(m.group_id));
    if (ids.length === 0) return [];
    return (await rows<Row>(this.db.from("groups").select("*").in("id", ids))).map(groupFrom);
  }

  async insertGroup(group: Group, owner: Member) {
    await ok(
      this.db.from("groups").insert({
        id: group.id,
        name: group.name,
        emoji: group.emoji,
        created_by: group.createdBy,
      }),
    );
    try {
      await this.insertMember(owner);
    } catch (error) {
      await this.db.from("groups").delete().eq("id", group.id);
      throw error;
    }
  }

  async members(groupId: string) {
    return (await rows<Row>(this.db.from("members").select("*").eq("group_id", groupId).order("created_at"))).map(memberFrom);
  }

  async member(id: string) {
    const row = await maybe<Row>(this.db.from("members").select("*").eq("id", id).maybeSingle());
    return row ? memberFrom(row) : null;
  }

  async insertMember(member: Member) {
    await ok(
      this.db.from("members").insert({
        id: member.id,
        group_id: member.groupId,
        profile_id: member.profileId,
        display_name: member.displayName,
        phone10: member.phone10,
        role: member.role,
      }),
    );
  }

  async expenses(groupId: string) {
    return (
      await rows<Row>(
        this.db.from("expenses").select("*").eq("group_id", groupId).is("deleted_at", null).order("spent_on", { ascending: false }),
      )
    ).map(expenseFrom);
  }

  async expense(id: string) {
    const row = await maybe<Row>(this.db.from("expenses").select("*").eq("id", id).maybeSingle());
    return row ? expenseFrom(row) : null;
  }

  async sharesFor(expenseIds: string[]) {
    if (expenseIds.length === 0) return [];
    return (await rows<Row>(this.db.from("expense_shares").select("*").in("expense_id", expenseIds))).map(shareFrom);
  }

  async insertExpense(expense: Expense, shares: Share[], activity: Activity) {
    await ok(this.db.from("expenses").insert(expenseRow(expense)));
    await ok(this.db.from("expense_shares").insert(shares.map(shareRow)));
    await this.insertActivity(activity);
  }

  async replaceExpense(expense: Expense, shares: Share[], activity: Activity) {
    await ok(this.db.from("expenses").update(expenseRow(expense)).eq("id", expense.id));
    await ok(this.db.from("expense_shares").delete().eq("expense_id", expense.id));
    await ok(this.db.from("expense_shares").insert(shares.map(shareRow)));
    await this.insertActivity(activity);
  }

  async softDeleteExpense(id: string, activity: Activity) {
    await ok(this.db.from("expenses").update({ deleted_at: activity.createdAt }).eq("id", id));
    await this.insertActivity(activity);
  }

  async insertActivity(activity: Activity) {
    await ok(
      this.db.from("activity").insert({
        id: activity.id,
        group_id: activity.groupId,
        actor_member_id: activity.actorMemberId,
        kind: activity.kind,
        summary: activity.summary,
        created_at: activity.createdAt,
      }),
    );
  }

  async activityFor(groupIds: string[], limit: number) {
    if (groupIds.length === 0) return [];
    return (
      await rows<Row>(
        this.db.from("activity").select("*").in("group_id", groupIds).order("created_at", { ascending: false }).limit(limit),
      )
    ).map(activityFrom);
  }

  async openSettlement(groupId: string) {
    const row = await maybe<Row>(
      this.db.from("settlements").select("*").eq("group_id", groupId).in("status", ["proposed", "collecting"]).maybeSingle(),
    );
    return row ? settlementFrom(row) : null;
  }

  async settlement(id: string) {
    const row = await maybe<Row>(this.db.from("settlements").select("*").eq("id", id).maybeSingle());
    return row ? settlementFrom(row) : null;
  }

  async settlements(groupId: string) {
    return (await rows<Row>(this.db.from("settlements").select("*").eq("group_id", groupId))).map(settlementFrom);
  }

  async insertSettlement(settlement: Settlement, approvals: Approval[], transfers: Transfer[], activity: Activity) {
    await ok(
      this.db.from("settlements").insert({
        id: settlement.id,
        group_id: settlement.groupId,
        proposed_by_member_id: settlement.proposedByMemberId,
        status: settlement.status,
        created_at: settlement.createdAt,
        expires_at: settlement.expiresAt,
        settled_at: settlement.settledAt,
      }),
    );
    const approvalResult = await this.db.from("approvals").insert(
      approvals.map((a) => ({
        settlement_id: a.settlementId,
        member_id: a.memberId,
        status: a.status,
        channel: a.channel,
        decided_at: a.decidedAt,
      })),
    );
    if (approvalResult.error) {
      await this.db.from("settlements").delete().eq("id", settlement.id);
      throw new Error(approvalResult.error.message);
    }
    if (transfers.length > 0) {
      const transferResult = await this.db.from("transfers").insert(transfers.map(transferRow));
      if (transferResult.error) {
        await this.db.from("settlements").delete().eq("id", settlement.id);
        throw new Error(transferResult.error.message);
      }
    }
    await this.insertActivity(activity);
  }

  async updateSettlement(settlement: Settlement) {
    await ok(
      this.db
        .from("settlements")
        .update({ status: settlement.status, settled_at: settlement.settledAt, expires_at: settlement.expiresAt })
        .eq("id", settlement.id),
    );
  }

  async approvals(settlementId: string) {
    return (await rows<Row>(this.db.from("approvals").select("*").eq("settlement_id", settlementId))).map(approvalFrom);
  }

  async setApproval(approval: Approval) {
    await ok(
      this.db
        .from("approvals")
        .update({ status: approval.status, channel: approval.channel, decided_at: approval.decidedAt })
        .eq("settlement_id", approval.settlementId)
        .eq("member_id", approval.memberId),
    );
  }

  async setApprovalNotice(
    settlementId: string,
    memberId: string,
    status: Approval["notifyStatus"],
    error: string | null,
  ) {
    if (!status) return;
    await ok(
      this.db
        .from("approvals")
        .update({ notify_status: status, notify_error: error })
        .eq("settlement_id", settlementId)
        .eq("member_id", memberId),
    );
  }

  async transfers(settlementId: string) {
    return (await rows<Row>(this.db.from("transfers").select("*").eq("settlement_id", settlementId))).map(transferFrom);
  }

  async transfersForGroups(groupIds: string[]) {
    if (groupIds.length === 0) return [];
    const settlements = await rows<Row>(
      this.db.from("settlements").select("id").in("group_id", groupIds).neq("status", "cancelled"),
    );
    const ids = settlements.map((s) => String(s.id));
    if (ids.length === 0) return [];
    return (await rows<Row>(this.db.from("transfers").select("*").in("settlement_id", ids))).map(transferFrom);
  }

  async transfer(id: string) {
    const row = await maybe<Row>(this.db.from("transfers").select("*").eq("id", id).maybeSingle());
    return row ? transferFrom(row) : null;
  }

  async transferByTransaction(transactionId: string) {
    const row = await maybe<Row>(this.db.from("transfers").select("*").eq("pey_transaction_id", transactionId).maybeSingle());
    return row ? transferFrom(row) : null;
  }

  async transferByQr(qrId: string) {
    const row = await maybe<Row>(this.db.from("transfers").select("*").eq("pey_qr_id", qrId).maybeSingle());
    return row ? transferFrom(row) : null;
  }

  async updateTransfer(transfer: Transfer) {
    await ok(this.db.from("transfers").update(transferRow(transfer)).eq("id", transfer.id));
  }

  async setTransferNotice(transferId: string, error: string | null) {
    await ok(this.db.from("transfers").update({ notify_error: error }).eq("id", transferId));
  }

  async recordEvent(event: PeyEvent) {
    const { error } = await this.db.from("pey_events").insert({
      webhook_id: event.webhookId,
      type: event.type,
      payload: event.payload ?? {},
      note: event.note,
      processed_at: event.processedAt,
      created_at: event.createdAt,
    });
    if (!error) return true;
    if (error.message.toLowerCase().includes("duplicate") || error.message.toLowerCase().includes("unique")) return false;
    throw new Error(error.message);
  }

  async forgetEvent(webhookId: string) {
    await ok(this.db.from("pey_events").delete().eq("webhook_id", webhookId));
  }

  async noteEvent(webhookId: string, note: string) {
    await ok(
      this.db.from("pey_events").update({ note, processed_at: new Date().toISOString() }).eq("webhook_id", webhookId),
    );
  }

  async messages(phone10: string, limit: number) {
    const list = await rows<Row>(
      this.db.from("bot_messages").select("*").eq("phone10", phone10).order("created_at", { ascending: false }).limit(limit),
    );
    return list.reverse().map((row) => ({
      id: String(row.id),
      phone10: String(row.phone10),
      direction: row.direction as BotMessage["direction"],
      body: String(row.body),
      waMessageId: (row.wa_message_id as string | null) ?? null,
      createdAt: String(row.created_at),
    }));
  }

  async insertMessage(message: BotMessage) {
    await ok(
      this.db.from("bot_messages").insert({
        id: message.id,
        phone10: message.phone10,
        direction: message.direction,
        body: message.body,
        wa_message_id: message.waMessageId,
        created_at: message.createdAt,
      }),
    );
  }

  async hasMessage(waMessageId: string) {
    const row = await maybe<Row>(this.db.from("bot_messages").select("id").eq("wa_message_id", waMessageId).maybeSingle());
    return !!row;
  }

  async lastInboundAt(phone10: string) {
    const row = await maybe<Row>(
      this.db
        .from("bot_messages")
        .select("created_at")
        .eq("phone10", phone10)
        .eq("direction", "in")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    );
    return row ? String(row.created_at) : null;
  }

  async draft(phone10: string) {
    const row = await maybe<Row>(this.db.from("bot_drafts").select("*").eq("phone10", phone10).maybeSingle());
    return row ? draftFrom(row) : null;
  }

  async saveDraft(draft: BotDraft) {
    const { phone10, ...payload } = draft;
    await ok(this.db.from("bot_drafts").upsert({ phone10, payload, updated_at: draft.updatedAt }));
  }

  async clearDraft(phone10: string) {
    await ok(this.db.from("bot_drafts").delete().eq("phone10", phone10));
  }

  async resetDemo() {
    throw new Error("Reiniciar la demo solo está disponible en modo mock.");
  }
}

function expenseRow(expense: Expense) {
  return {
    id: expense.id,
    group_id: expense.groupId,
    payer_member_id: expense.payerMemberId,
    amount_cents: expense.amountCents,
    description: expense.description,
    category: expense.category,
    spent_on: expense.spentOn,
    split_mode: expense.splitMode,
    created_by: expense.createdBy,
    created_at: expense.createdAt,
    updated_at: expense.updatedAt,
    deleted_at: expense.deletedAt,
  };
}

function shareRow(share: Share) {
  return {
    id: share.id,
    expense_id: share.expenseId,
    member_id: share.memberId,
    amount_cents: share.amountCents,
    exact_cents: share.exactCents,
    percent_bps: share.percentBps,
    share_units: share.shareUnits,
  };
}

function transferRow(transfer: Transfer) {
  return {
    id: transfer.id,
    settlement_id: transfer.settlementId,
    debtor_member_id: transfer.debtorMemberId,
    creditor_member_id: transfer.creditorMemberId,
    amount_cents: transfer.amountCents,
    charge_cents: transfer.chargeCents,
    status: transfer.status,
    pey_transaction_id: transfer.peyTransactionId,
    pey_codi_id: transfer.peyCodiId,
    pey_qr_id: transfer.peyQrId,
    qr_image: transfer.qrImage,
    qr_token: transfer.qrToken,
    num_ref: transfer.numRef,
    bank_account_id: transfer.bankAccountId,
    expires_at: transfer.expiresAt,
    paid_at: transfer.paidAt,
    tracking_key: transfer.trackingKey,
    failure: transfer.failure,
  };
}
