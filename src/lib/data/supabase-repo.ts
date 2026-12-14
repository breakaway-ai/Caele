import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { checkPassword } from "@/lib/auth/passwords";
import { requireSupabase } from "@/lib/env";
import type {
  Activity,
  Expense,
  Friendship,
  Group,
  GroupMember,
  Payer,
  Payment,
  Person,
  PeyEventRow,
  Profile,
  Repo,
  Share,
  StoredProfile,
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
  email: String(row.email),
  displayName: String(row.display_name),
  phone10: (row.phone10 as string | null) ?? null,
  accountHolderName: (row.account_holder_name as string | null) ?? null,
  clabeLast4: (row.clabe_last4 as string | null) ?? null,
  peyBankAccountId: (row.pey_bank_account_id as string | null) ?? null,
  codiStatus: row.codi_status as Profile["codiStatus"],
  codiError: (row.codi_error as string | null) ?? null,
  createdAt: String(row.created_at),
});

const personFrom = (row: Row): Person => ({
  id: String(row.id),
  profileId: (row.profile_id as string | null) ?? null,
  displayName: String(row.display_name),
  email: (row.email as string | null) ?? null,
  phone10: (row.phone10 as string | null) ?? null,
  createdAt: String(row.created_at),
});

const groupFrom = (row: Row): Group => ({
  id: String(row.id),
  name: String(row.name),
  createdBy: String(row.created_by),
  simplifyDebts: Boolean(row.simplify_debts),
  inviteToken: String(row.invite_token),
  createdAt: String(row.created_at),
});

const memberFrom = (row: Row): GroupMember => ({
  id: String(row.id),
  groupId: String(row.group_id),
  personId: String(row.person_id),
  role: row.role as GroupMember["role"],
  createdAt: String(row.created_at),
});

const expenseFrom = (row: Row): Expense => ({
  id: String(row.id),
  groupId: (row.group_id as string | null) ?? null,
  amountCents: Number(row.amount_cents),
  description: String(row.description),
  category: String(row.category),
  spentOn: String(row.spent_on).slice(0, 10),
  notes: (row.notes as string | null) ?? null,
  receiptPath: (row.receipt_path as string | null) ?? null,
  splitMode: row.split_mode as Expense["splitMode"],
  createdBy: (row.created_by as string | null) ?? null,
  createdAt: String(row.created_at),
  updatedAt: String(row.updated_at),
  deletedAt: (row.deleted_at as string | null) ?? null,
});

const payerFrom = (row: Row): Payer => ({
  expenseId: String(row.expense_id),
  personId: String(row.person_id),
  amountCents: Number(row.amount_cents),
});

const shareFrom = (row: Row): Share => ({
  id: String(row.id),
  expenseId: String(row.expense_id),
  personId: String(row.person_id),
  amountCents: Number(row.amount_cents),
  exactCents: (row.exact_cents as number | null) ?? null,
  percentBps: (row.percent_bps as number | null) ?? null,
  shareUnits: (row.share_units as number | null) ?? null,
});

const paymentFrom = (row: Row): Payment => ({
  id: String(row.id),
  groupId: (row.group_id as string | null) ?? null,
  debtorPersonId: String(row.debtor_person_id),
  creditorPersonId: String(row.creditor_person_id),
  amountCents: Number(row.amount_cents),
  chargeCents: Number(row.charge_cents),
  method: row.method as Payment["method"],
  intent: row.intent as Payment["intent"],
  status: row.status as Payment["status"],
  createdBy: (row.created_by as string | null) ?? null,
  peyTransactionId: (row.pey_transaction_id as string | null) ?? null,
  peyCodiId: (row.pey_codi_id as string | null) ?? null,
  peyQrId: (row.pey_qr_id as string | null) ?? null,
  qrImage: (row.qr_image as string | null) ?? null,
  qrString: (row.qr_string as string | null) ?? null,
  numRef: String(row.num_ref),
  bankAccountId: (row.bank_account_id as string | null) ?? null,
  expiresAt: (row.expires_at as string | null) ?? null,
  paidAt: (row.paid_at as string | null) ?? null,
  trackingKey: (row.tracking_key as string | null) ?? null,
  failure: (row.failure as string | null) ?? null,
  createdAt: String(row.created_at),
});

const activityFrom = (row: Row): Activity => ({
  id: String(row.id),
  groupId: (row.group_id as string | null) ?? null,
  actorPersonId: (row.actor_person_id as string | null) ?? null,
  kind: String(row.kind),
  summary: String(row.summary),
  visiblePersonIds: ((row.visible_person_ids as string[] | null) ?? []).map(String),
  createdAt: String(row.created_at),
});

const profileTo = (profile: StoredProfile) => ({
  id: profile.id,
  email: profile.email,
  display_name: profile.displayName,
  phone10: profile.phone10,
  account_holder_name: profile.accountHolderName,
  clabe_last4: profile.clabeLast4,
  pey_bank_account_id: profile.peyBankAccountId,
  codi_status: profile.codiStatus,
  codi_error: profile.codiError,
  created_at: profile.createdAt,
});

const expenseTo = (expense: Expense) => ({
  id: expense.id,
  group_id: expense.groupId,
  amount_cents: expense.amountCents,
  description: expense.description,
  category: expense.category,
  spent_on: expense.spentOn,
  notes: expense.notes,
  receipt_path: expense.receiptPath,
  split_mode: expense.splitMode,
  created_by: expense.createdBy,
  created_at: expense.createdAt,
  updated_at: expense.updatedAt,
  deleted_at: expense.deletedAt,
});

const paymentTo = (payment: Payment) => ({
  id: payment.id,
  group_id: payment.groupId,
  debtor_person_id: payment.debtorPersonId,
  creditor_person_id: payment.creditorPersonId,
  amount_cents: payment.amountCents,
  charge_cents: payment.chargeCents,
  method: payment.method,
  intent: payment.intent,
  status: payment.status,
  created_by: payment.createdBy,
  pey_transaction_id: payment.peyTransactionId,
  pey_codi_id: payment.peyCodiId,
  pey_qr_id: payment.peyQrId,
  qr_image: payment.qrImage,
  qr_string: payment.qrString,
  num_ref: payment.numRef,
  bank_account_id: payment.bankAccountId,
  expires_at: payment.expiresAt,
  paid_at: payment.paidAt,
  tracking_key: payment.trackingKey,
  failure: payment.failure,
  created_at: payment.createdAt,
});

function embedded(value: unknown): Row | null {
  if (!value || typeof value !== "object") return null;
  if (Array.isArray(value)) {
    const first = value[0];
    return first && typeof first === "object" ? (first as Row) : null;
  }
  return value as Row;
}

export class SupabaseRepo implements Repo {
  private readonly database = client();

  private sb() {
    return this.database;
  }

  async profile(id: string) {
    const row = await maybe<Row>(this.sb().from("profiles").select("*").eq("id", id).maybeSingle());
    return row ? profileFrom(row) : null;
  }

  async profileByEmail(email: string) {
    const row = await maybe<Row>(this.sb().from("profiles").select("*").ilike("email", email).maybeSingle());
    return row ? profileFrom(row) : null;
  }

  async profileByPhone(phone10: string) {
    const row = await maybe<Row>(this.sb().from("profiles").select("*").eq("phone10", phone10).maybeSingle());
    return row ? profileFrom(row) : null;
  }

  async profilesAwaitingCodi() {
    const data = await rows<Row>(
      this.sb().from("profiles").select("*").in("codi_status", ["pending", "processing"]).not("pey_bank_account_id", "is", null),
    );
    return data.map(profileFrom);
  }

  async profileByBank(peyBankAccountId: string) {
    const row = await maybe<Row>(this.sb().from("profiles").select("*").eq("pey_bank_account_id", peyBankAccountId).maybeSingle());
    return row ? profileFrom(row) : null;
  }

  async verifyPassword(email: string, password: string) {
    const row = await maybe<Row>(this.sb().from("profiles").select("*").ilike("email", email).maybeSingle());
    if (!row) return null;
    const hash = (row.password_hash as string | null) ?? null;
    if (!checkPassword(password, hash)) return null;
    return profileFrom(row);
  }

  async insertProfile(profile: StoredProfile) {
    await ok(this.sb().from("profiles").insert(profileTo(profile)));
  }

  async updateProfile(id: string, patch: Partial<Profile>) {
    const column: Record<string, unknown> = {};
    if (patch.email !== undefined) column.email = patch.email;
    if (patch.displayName !== undefined) column.display_name = patch.displayName;
    if (patch.phone10 !== undefined) column.phone10 = patch.phone10;
    if (patch.accountHolderName !== undefined) column.account_holder_name = patch.accountHolderName;
    if (patch.clabeLast4 !== undefined) column.clabe_last4 = patch.clabeLast4;
    if (patch.peyBankAccountId !== undefined) column.pey_bank_account_id = patch.peyBankAccountId;
    if (patch.codiStatus !== undefined) column.codi_status = patch.codiStatus;
    if (patch.codiError !== undefined) column.codi_error = patch.codiError;
    await ok(this.sb().from("profiles").update(column).eq("id", id));
  }

  async person(id: string) {
    const row = await maybe<Row>(this.sb().from("people").select("*").eq("id", id).maybeSingle());
    return row ? personFrom(row) : null;
  }

  async personByProfile(profileId: string) {
    const row = await maybe<Row>(this.sb().from("people").select("*").eq("profile_id", profileId).maybeSingle());
    return row ? personFrom(row) : null;
  }

  async personByEmail(email: string) {
    const row = await maybe<Row>(this.sb().from("people").select("*").ilike("email", email).maybeSingle());
    return row ? personFrom(row) : null;
  }

  async personByPhone(phone10: string) {
    const row = await maybe<Row>(this.sb().from("people").select("*").eq("phone10", phone10).maybeSingle());
    return row ? personFrom(row) : null;
  }

  async people(ids: string[]) {
    if (ids.length === 0) return [];
    return (await rows<Row>(this.sb().from("people").select("*").in("id", ids))).map(personFrom);
  }

  async insertPerson(person: Person) {
    await ok(
      this.sb().from("people").insert({
        id: person.id,
        profile_id: person.profileId,
        display_name: person.displayName,
        email: person.email,
        phone10: person.phone10,
        created_at: person.createdAt,
      }),
    );
  }

  async updatePerson(id: string, patch: Partial<Person>) {
    const column: Record<string, unknown> = {};
    if (patch.profileId !== undefined) column.profile_id = patch.profileId;
    if (patch.displayName !== undefined) column.display_name = patch.displayName;
    if (patch.email !== undefined) column.email = patch.email;
    if (patch.phone10 !== undefined) column.phone10 = patch.phone10;
    await ok(this.sb().from("people").update(column).eq("id", id));
  }

  async mergePeople(fromId: string, intoId: string) {
    if (fromId === intoId) return;
    const sb = this.sb();
    const fromMembers = (await rows<Row>(sb.from("group_members").select("*").eq("person_id", fromId))).map(memberFrom);
    const intoMembers = (await rows<Row>(sb.from("group_members").select("group_id").eq("person_id", intoId))).map((row) =>
      String(row.group_id),
    );
    for (const member of fromMembers) {
      if (intoMembers.includes(member.groupId)) await ok(sb.from("group_members").delete().eq("id", member.id));
      else await ok(sb.from("group_members").update({ person_id: intoId }).eq("id", member.id));
    }
    await ok(sb.from("expense_payers").update({ person_id: intoId }).eq("person_id", fromId));
    await ok(sb.from("expense_shares").update({ person_id: intoId }).eq("person_id", fromId));
    await ok(sb.from("receipt_assignments").update({ person_id: intoId }).eq("person_id", fromId));
    await ok(sb.from("payments").update({ debtor_person_id: intoId }).eq("debtor_person_id", fromId));
    await ok(sb.from("payments").update({ creditor_person_id: intoId }).eq("creditor_person_id", fromId));
    await ok(sb.from("friendships").update({ person_id: intoId }).eq("person_id", fromId));
    await ok(sb.from("activity").update({ actor_person_id: intoId }).eq("actor_person_id", fromId));
    await ok(sb.from("people").delete().eq("id", fromId));
  }

  async friendships(ownerId: string) {
    return (await rows<Row>(this.sb().from("friendships").select("*").eq("owner_id", ownerId))).map(
      (row): Friendship => ({
        ownerId: String(row.owner_id),
        personId: String(row.person_id),
        createdAt: String(row.created_at),
      }),
    );
  }

  async friendOwners(personId: string) {
    return (await rows<Row>(this.sb().from("friendships").select("*").eq("person_id", personId))).map(
      (row): Friendship => ({
        ownerId: String(row.owner_id),
        personId: String(row.person_id),
        createdAt: String(row.created_at),
      }),
    );
  }

  async insertFriendship(row: Friendship) {
    const { error } = await this.sb().from("friendships").insert({
      owner_id: row.ownerId,
      person_id: row.personId,
      created_at: row.createdAt,
    });
    if (error && !error.message.toLowerCase().includes("duplicate")) throw new Error(error.message);
  }

  async group(id: string) {
    const row = await maybe<Row>(this.sb().from("groups").select("*").eq("id", id).maybeSingle());
    return row ? groupFrom(row) : null;
  }

  async groupByInvite(token: string) {
    const row = await maybe<Row>(this.sb().from("groups").select("*").eq("invite_token", token).maybeSingle());
    return row ? groupFrom(row) : null;
  }

  async groupsForPerson(personId: string) {
    const data = await rows<Row>(this.sb().from("group_members").select("groups(*)").eq("person_id", personId));
    const groups: Group[] = [];
    for (const row of data) {
      const groupRow = embedded(row.groups);
      if (groupRow) groups.push(groupFrom(groupRow));
    }
    return groups;
  }

  async insertGroup(group: Group, owner: GroupMember) {
    await ok(
      this.sb().from("groups").insert({
        id: group.id,
        name: group.name,
        created_by: group.createdBy,
        simplify_debts: group.simplifyDebts,
        invite_token: group.inviteToken,
        created_at: group.createdAt,
      }),
    );
    await this.insertMember(owner);
  }

  async updateGroup(group: Group) {
    await ok(
      this.sb()
        .from("groups")
        .update({ name: group.name, simplify_debts: group.simplifyDebts, invite_token: group.inviteToken })
        .eq("id", group.id),
    );
  }

  async members(groupId: string) {
    return (await rows<Row>(this.sb().from("group_members").select("*").eq("group_id", groupId))).map(memberFrom);
  }

  async membersInGroups(groupIds: string[]) {
    if (groupIds.length === 0) return [];
    return (await rows<Row>(this.sb().from("group_members").select("*").in("group_id", groupIds))).map(memberFrom);
  }

  async membershipsForPerson(personId: string) {
    return (await rows<Row>(this.sb().from("group_members").select("*").eq("person_id", personId))).map(memberFrom);
  }

  async memberInGroup(groupId: string, personId: string) {
    const row = await maybe<Row>(
      this.sb().from("group_members").select("*").eq("group_id", groupId).eq("person_id", personId).maybeSingle(),
    );
    return row ? memberFrom(row) : null;
  }

  async insertMember(member: GroupMember) {
    await ok(
      this.sb().from("group_members").insert({
        id: member.id,
        group_id: member.groupId,
        person_id: member.personId,
        role: member.role,
        created_at: member.createdAt,
      }),
    );
  }

  async expensesInGroups(groupIds: string[]) {
    if (groupIds.length === 0) return [];
    return (
      await rows<Row>(this.sb().from("expenses").select("*").in("group_id", groupIds).is("deleted_at", null))
    ).map(expenseFrom);
  }

  async expensesLooseFor(personId: string) {
    const [payerRows, shareRows] = await Promise.all([
      rows<Row>(this.sb().from("expense_payers").select("expenses(*)").eq("person_id", personId)),
      rows<Row>(this.sb().from("expense_shares").select("expenses(*)").eq("person_id", personId)),
    ]);
    const byId = new Map<string, Expense>();
    for (const row of [...payerRows, ...shareRows]) {
      const expenseRow = embedded(row.expenses);
      if (!expenseRow || expenseRow.group_id || expenseRow.deleted_at) continue;
      const expense = expenseFrom(expenseRow);
      byId.set(expense.id, expense);
    }
    return [...byId.values()];
  }

  async expense(id: string) {
    const row = await maybe<Row>(this.sb().from("expenses").select("*").eq("id", id).maybeSingle());
    return row ? expenseFrom(row) : null;
  }

  async payersFor(expenseIds: string[]) {
    if (expenseIds.length === 0) return [];
    return (await rows<Row>(this.sb().from("expense_payers").select("*").in("expense_id", expenseIds))).map(payerFrom);
  }

  async sharesFor(expenseIds: string[]) {
    if (expenseIds.length === 0) return [];
    return (await rows<Row>(this.sb().from("expense_shares").select("*").in("expense_id", expenseIds))).map(shareFrom);
  }

  async insertExpense(expense: Expense, payers: Payer[], shares: Share[], activity: Activity) {
    await ok(this.sb().from("expenses").insert(expenseTo(expense)));
    try {
      await Promise.all([
        payers.length
          ? ok(
              this.sb()
                .from("expense_payers")
                .insert(payers.map((payer) => ({ expense_id: payer.expenseId, person_id: payer.personId, amount_cents: payer.amountCents }))),
            )
          : Promise.resolve(),
        shares.length
          ? ok(
              this.sb()
                .from("expense_shares")
                .insert(
                  shares.map((share) => ({
                    id: share.id,
                    expense_id: share.expenseId,
                    person_id: share.personId,
                    amount_cents: share.amountCents,
                    exact_cents: share.exactCents,
                    percent_bps: share.percentBps,
                    share_units: share.shareUnits,
                  })),
                ),
            )
          : Promise.resolve(),
      ]);
      await this.insertActivity(activity);
    } catch (error) {
      await this.sb().from("expenses").delete().eq("id", expense.id);
      throw error;
    }
  }

  async replaceExpense(expense: Expense, payers: Payer[], shares: Share[], activity: Activity) {
    await ok(this.sb().from("expenses").update(expenseTo(expense)).eq("id", expense.id));
    await ok(this.sb().from("expense_payers").delete().eq("expense_id", expense.id));
    await ok(this.sb().from("expense_shares").delete().eq("expense_id", expense.id));
    if (payers.length) {
      await ok(
        this.sb()
          .from("expense_payers")
          .insert(payers.map((payer) => ({ expense_id: payer.expenseId, person_id: payer.personId, amount_cents: payer.amountCents }))),
      );
    }
    if (shares.length) {
      await ok(
        this.sb()
          .from("expense_shares")
          .insert(
            shares.map((share) => ({
              id: share.id,
              expense_id: share.expenseId,
              person_id: share.personId,
              amount_cents: share.amountCents,
              exact_cents: share.exactCents,
              percent_bps: share.percentBps,
              share_units: share.shareUnits,
            })),
          ),
      );
    }
    await this.insertActivity(activity);
  }

  async receiptFor(expenseId: string) {
    const [header, itemRows] = await Promise.all([
      maybe<Row>(this.sb().from("receipts").select("*").eq("expense_id", expenseId).maybeSingle()),
      rows<Row>(this.sb().from("receipt_items").select("*").eq("expense_id", expenseId).order("position")),
    ]);
    if (!header) return null;
    const items = itemRows.map(
      (row): import("./types").ReceiptItemRow => ({
        id: String(row.id),
        expenseId: String(row.expense_id),
        position: Number(row.position),
        name: String(row.name),
        quantity: Number(row.quantity),
        unitCents: Number(row.unit_cents),
        lineCents: Number(row.line_cents),
      }),
    );
    const ids = items.map((item) => item.id);
    const assignments = ids.length
      ? (
          await rows<Row>(this.sb().from("receipt_assignments").select("*").in("item_id", ids))
        ).map(
          (row): import("./types").ReceiptAssignmentRow => ({
            itemId: String(row.item_id),
            personId: String(row.person_id),
            units: row.units === null || row.units === undefined ? null : Number(row.units),
          }),
        )
      : [];
    const stored: import("./types").StoredReceipt = {
      header: {
        expenseId: String(header.expense_id),
        merchant: (header.merchant as string | null) ?? null,
        taxCents: Number(header.tax_cents),
        tipCents: Number(header.tip_cents),
        discountCents: Number(header.discount_cents),
        extraCents: Number(header.extra_cents ?? 0),
        adjustmentMode: header.adjustment_mode === "even" ? "even" : "proportional",
      },
      items,
      assignments,
    };
    return stored;
  }

  async replaceReceipt(receipt: import("./types").StoredReceipt) {
    const sb = this.sb();
    await ok(sb.from("receipt_items").delete().eq("expense_id", receipt.header.expenseId));
    await Promise.all([
      ok(
        sb.from("receipts").upsert({
          expense_id: receipt.header.expenseId,
          merchant: receipt.header.merchant,
          tax_cents: receipt.header.taxCents,
          tip_cents: receipt.header.tipCents,
          discount_cents: receipt.header.discountCents,
          extra_cents: receipt.header.extraCents,
          adjustment_mode: receipt.header.adjustmentMode,
        }),
      ),
      receipt.items.length
        ? ok(
            sb.from("receipt_items").insert(
              receipt.items.map((item) => ({
                id: item.id,
                expense_id: item.expenseId,
                position: item.position,
                name: item.name,
                quantity: item.quantity,
                unit_cents: item.unitCents,
                line_cents: item.lineCents,
              })),
            ),
          )
        : Promise.resolve(),
    ]);
    if (receipt.assignments.length) {
      await ok(
        sb.from("receipt_assignments").insert(
          receipt.assignments.map((row) => ({
            item_id: row.itemId,
            person_id: row.personId,
            units: row.units,
          })),
        ),
      );
    }
  }

  async discardExpense(id: string, activityId: string | null) {
    const sb = this.sb();
    if (activityId) await ok(sb.from("activity").delete().eq("id", activityId));
    await ok(sb.from("expenses").delete().eq("id", id));
  }

  async softDeleteExpense(id: string, activity: Activity) {
    await ok(this.sb().from("expenses").update({ deleted_at: activity.createdAt, updated_at: activity.createdAt }).eq("id", id));
    await this.insertActivity(activity);
  }

  async paymentsForGroups(groupIds: string[]) {
    if (groupIds.length === 0) return [];
    return (await rows<Row>(this.sb().from("payments").select("*").in("group_id", groupIds))).map(paymentFrom);
  }

  async paymentsLooseFor(personId: string) {
    const [debtors, creditors] = await Promise.all([
      rows<Row>(this.sb().from("payments").select("*").is("group_id", null).eq("debtor_person_id", personId)),
      rows<Row>(this.sb().from("payments").select("*").is("group_id", null).eq("creditor_person_id", personId)),
    ]);
    const byId = new Map<string, Payment>();
    for (const row of [...debtors, ...creditors]) {
      const payment = paymentFrom(row);
      byId.set(payment.id, payment);
    }
    return [...byId.values()];
  }

  async payment(id: string) {
    const row = await maybe<Row>(this.sb().from("payments").select("*").eq("id", id).maybeSingle());
    return row ? paymentFrom(row) : null;
  }

  async paymentByTransaction(transactionId: string) {
    const row = await maybe<Row>(this.sb().from("payments").select("*").eq("pey_transaction_id", transactionId).maybeSingle());
    return row ? paymentFrom(row) : null;
  }

  async paymentByQr(qrId: string) {
    const row = await maybe<Row>(this.sb().from("payments").select("*").eq("pey_qr_id", qrId).maybeSingle());
    return row ? paymentFrom(row) : null;
  }

  async insertPayment(payment: Payment) {
    await ok(this.sb().from("payments").insert(paymentTo(payment)));
  }

  async updatePayment(payment: Payment) {
    await ok(this.sb().from("payments").update(paymentTo(payment)).eq("id", payment.id));
  }

  async activityFor(personId: string, limit: number, knownGroupIds?: string[]) {
    const groupIds =
      knownGroupIds ??
      (await rows<Row>(this.sb().from("group_members").select("group_id").eq("person_id", personId))).map((row) =>
        String(row.group_id),
      );
    const queries = [
      rows<Row>(this.sb().from("activity").select("*").contains("visible_person_ids", [personId]).order("created_at", { ascending: false }).limit(limit)),
    ];
    if (groupIds.length) {
      queries.push(
        rows<Row>(this.sb().from("activity").select("*").in("group_id", groupIds).order("created_at", { ascending: false }).limit(limit)),
      );
    }
    const lists = await Promise.all(queries);
    const byId = new Map<string, Activity>();
    for (const row of lists.flat()) {
      const activity = activityFrom(row);
      byId.set(activity.id, activity);
    }
    return [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
  }

  async insertActivity(activity: Activity) {
    await ok(
      this.sb().from("activity").insert({
        id: activity.id,
        group_id: activity.groupId,
        actor_person_id: activity.actorPersonId,
        kind: activity.kind,
        summary: activity.summary,
        visible_person_ids: activity.visiblePersonIds,
        created_at: activity.createdAt,
      }),
    );
  }

  async recordEvent(event: PeyEventRow) {
    const { error } = await this.sb().from("pey_events").insert({
      webhook_id: event.webhookId,
      type: event.type,
      payload: event.payload,
      note: event.note,
      processed_at: event.processedAt,
      created_at: event.createdAt,
    });
    if (error) {
      if (error.message.toLowerCase().includes("duplicate") || ("code" in error && error.code === "23505")) return false;
      throw new Error(error.message);
    }
    return true;
  }

  async forgetEvent(webhookId: string) {
    await ok(this.sb().from("pey_events").delete().eq("webhook_id", webhookId));
  }

  async noteEvent(webhookId: string, note: string) {
    await ok(
      this.sb().from("pey_events").update({ note, processed_at: new Date().toISOString() }).eq("webhook_id", webhookId),
    );
  }

  async saveReceipt(id: string, bytes: Uint8Array, contentType: string) {
    const { error } = await this.sb()
      .storage.from("receipts")
      .upload(id, bytes, { contentType, upsert: true });
    if (error) throw new Error(error.message);
    return `storage:${id}:${contentType}`;
  }

  async readReceipt(receiptPath: string) {
    const match = /^storage:([^:]+):(.+)$/.exec(receiptPath);
    if (!match) return null;
    const { data, error } = await this.sb().storage.from("receipts").download(match[1]);
    if (error || !data) return null;
    const bytes = new Uint8Array(await data.arrayBuffer());
    return { bytes, contentType: match[2] };
  }
}
