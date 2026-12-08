import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { checkPassword } from "@/lib/auth/passwords";
import { buildSeed, publicProfile } from "./seed";
import type {
  Activity,
  Approval,
  BotDraft,
  BotMessage,
  Db,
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

const FILE = path.join(process.cwd(), ".data", "caele.json");

function withoutPassword(profile: StoredProfile): Profile {
  return publicProfile(profile);
}

export class MockRepo implements Repo {
  constructor(private readonly file = FILE) {}

  private db: Db | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  private run<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
    const job = this.queue.then(async () => {
      const db = await this.load();
      const result = await fn(db);
      await this.persist(db);
      return result;
    });
    this.queue = job.then(
      () => undefined,
      () => undefined,
    );
    return job;
  }

  private async load(): Promise<Db> {
    if (this.db) return this.db;
    try {
      const raw = await readFile(this.file, "utf8");
      const parsed = JSON.parse(raw) as Db;
      if (parsed.version !== 1) throw new Error("version");
      this.db = parsed;
    } catch {
      this.db = buildSeed();
      await this.persist(this.db);
    }
    return this.db;
  }

  private async persist(db: Db) {
    await mkdir(path.dirname(this.file), { recursive: true });
    await writeFile(this.file, JSON.stringify(db));
  }

  profile(id: string) {
    return this.run((db) => {
      const found = db.profiles.find((p) => p.id === id);
      return found ? withoutPassword(found) : null;
    });
  }

  profileByPhone(phone10: string) {
    return this.run((db) => {
      const found = db.profiles.find((p) => p.phone10 === phone10);
      return found ? withoutPassword(found) : null;
    });
  }

  profileByBank(peyBankAccountId: string) {
    return this.run((db) => {
      const found = db.profiles.find((p) => p.peyBankAccountId === peyBankAccountId);
      return found ? withoutPassword(found) : null;
    });
  }

  verifyPassword(phone10: string, password: string) {
    return this.run((db) => {
      const found = db.profiles.find((p) => p.phone10 === phone10);
      if (!found || !checkPassword(password, found.passwordHash)) return null;
      return withoutPassword(found);
    });
  }

  insertProfile(profile: StoredProfile) {
    return this.run((db) => {
      if (db.profiles.some((p) => p.phone10 === profile.phone10 || p.id === profile.id)) {
        throw new Error("Ese celular ya tiene cuenta.");
      }
      db.profiles.push(profile);
    });
  }

  updateProfile(id: string, patch: Partial<Profile>) {
    return this.run((db) => {
      const found = db.profiles.find((p) => p.id === id);
      if (!found) throw new Error("No encontramos la cuenta.");
      Object.assign(found, patch);
    });
  }

  linkMembers(profileId: string, phone10: string) {
    return this.run((db) => {
      for (const member of db.members) {
        if (member.phone10 === phone10 && !member.profileId) member.profileId = profileId;
      }
    });
  }

  group(id: string) {
    return this.run((db) => db.groups.find((g) => g.id === id) ?? null);
  }

  groupsForProfile(profileId: string) {
    return this.run((db) => {
      const ids = new Set(db.members.filter((m) => m.profileId === profileId).map((m) => m.groupId));
      return db.groups.filter((g) => ids.has(g.id));
    });
  }

  groupsForPhone(phone10: string) {
    return this.run((db) => {
      const ids = new Set(db.members.filter((m) => m.phone10 === phone10).map((m) => m.groupId));
      return db.groups.filter((g) => ids.has(g.id));
    });
  }

  insertGroup(group: Group, owner: Member) {
    return this.run((db) => {
      db.groups.push(group);
      db.members.push(owner);
    });
  }

  members(groupId: string) {
    return this.run((db) => db.members.filter((m) => m.groupId === groupId));
  }

  member(id: string) {
    return this.run((db) => db.members.find((m) => m.id === id) ?? null);
  }

  insertMember(member: Member) {
    return this.run((db) => {
      if (db.members.some((m) => m.groupId === member.groupId && m.phone10 === member.phone10)) {
        throw new Error("Esa persona ya está en el grupo.");
      }
      db.members.push(member);
    });
  }

  expenses(groupId: string) {
    return this.run((db) => db.expenses.filter((e) => e.groupId === groupId && !e.deletedAt));
  }

  expense(id: string) {
    return this.run((db) => db.expenses.find((e) => e.id === id) ?? null);
  }

  sharesFor(expenseIds: string[]) {
    return this.run((db) => db.shares.filter((s) => expenseIds.includes(s.expenseId)));
  }

  insertExpense(expense: Expense, shares: Share[], activity: Activity) {
    return this.run((db) => {
      db.expenses.push(expense);
      db.shares.push(...shares);
      db.activity.push(activity);
    });
  }

  replaceExpense(expense: Expense, shares: Share[], activity: Activity) {
    return this.run((db) => {
      const index = db.expenses.findIndex((e) => e.id === expense.id);
      if (index < 0) throw new Error("No encontramos el gasto.");
      db.expenses[index] = expense;
      db.shares = db.shares.filter((s) => s.expenseId !== expense.id);
      db.shares.push(...shares);
      db.activity.push(activity);
    });
  }

  softDeleteExpense(id: string, activity: Activity) {
    return this.run((db) => {
      const expense = db.expenses.find((e) => e.id === id);
      if (!expense) throw new Error("No encontramos el gasto.");
      expense.deletedAt = activity.createdAt;
      db.activity.push(activity);
    });
  }

  insertActivity(activity: Activity) {
    return this.run((db) => {
      db.activity.push(activity);
    });
  }

  activityFor(groupIds: string[], limit: number) {
    return this.run((db) =>
      db.activity
        .filter((a) => groupIds.includes(a.groupId))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit),
    );
  }

  openSettlement(groupId: string) {
    return this.run(
      (db) => db.settlements.find((s) => s.groupId === groupId && (s.status === "proposed" || s.status === "collecting")) ?? null,
    );
  }

  settlement(id: string) {
    return this.run((db) => db.settlements.find((s) => s.id === id) ?? null);
  }

  settlements(groupId: string) {
    return this.run((db) => db.settlements.filter((s) => s.groupId === groupId));
  }

  insertSettlement(settlement: Settlement, approvals: Approval[], transfers: Transfer[], activity: Activity) {
    return this.run((db) => {
      if (db.settlements.some((s) => s.groupId === settlement.groupId && (s.status === "proposed" || s.status === "collecting"))) {
        throw new Error("Este grupo ya tiene una resolución abierta.");
      }
      db.settlements.push(settlement);
      db.approvals.push(...approvals);
      db.transfers.push(...transfers);
      db.activity.push(activity);
    });
  }

  updateSettlement(settlement: Settlement) {
    return this.run((db) => {
      const index = db.settlements.findIndex((s) => s.id === settlement.id);
      if (index < 0) throw new Error("No encontramos la resolución.");
      db.settlements[index] = settlement;
    });
  }

  approvals(settlementId: string) {
    return this.run((db) => db.approvals.filter((a) => a.settlementId === settlementId));
  }

  setApproval(approval: Approval) {
    return this.run((db) => {
      const index = db.approvals.findIndex(
        (a) => a.settlementId === approval.settlementId && a.memberId === approval.memberId,
      );
      if (index < 0) throw new Error("Esa persona no está en la resolución.");
      db.approvals[index] = approval;
    });
  }

  setApprovalNotice(
    settlementId: string,
    memberId: string,
    status: Approval["notifyStatus"],
    error: string | null,
  ) {
    return this.run((db) => {
      const approval = db.approvals.find((a) => a.settlementId === settlementId && a.memberId === memberId);
      if (!approval || !status) return;
      approval.notifyStatus = status;
      approval.notifyError = error;
    });
  }

  transfers(settlementId: string) {
    return this.run((db) => db.transfers.filter((t) => t.settlementId === settlementId));
  }

  transfersForGroups(groupIds: string[]) {
    return this.run((db) => {
      const ids = new Set(
        db.settlements.filter((s) => groupIds.includes(s.groupId) && s.status !== "cancelled").map((s) => s.id),
      );
      return db.transfers.filter((t) => ids.has(t.settlementId));
    });
  }

  transfer(id: string) {
    return this.run((db) => db.transfers.find((t) => t.id === id) ?? null);
  }

  transferByTransaction(transactionId: string) {
    return this.run((db) => db.transfers.find((t) => t.peyTransactionId === transactionId) ?? null);
  }

  transferByQr(qrId: string) {
    return this.run((db) => db.transfers.find((t) => t.peyQrId === qrId) ?? null);
  }

  updateTransfer(transfer: Transfer) {
    return this.run((db) => {
      const index = db.transfers.findIndex((t) => t.id === transfer.id);
      if (index < 0) throw new Error("No encontramos el cobro.");
      db.transfers[index] = transfer;
    });
  }

  setTransferNotice(transferId: string, error: string | null) {
    return this.run((db) => {
      const transfer = db.transfers.find((t) => t.id === transferId);
      if (transfer) transfer.notifyError = error;
    });
  }

  recordEvent(event: PeyEvent) {
    return this.run((db) => {
      if (db.events.some((e) => e.webhookId === event.webhookId)) return false;
      db.events.push(event);
      return true;
    });
  }

  forgetEvent(webhookId: string) {
    return this.run((db) => {
      db.events = db.events.filter((e) => e.webhookId !== webhookId);
    });
  }

  noteEvent(webhookId: string, note: string) {
    return this.run((db) => {
      const event = db.events.find((e) => e.webhookId === webhookId);
      if (event) {
        event.note = note;
        event.processedAt = new Date().toISOString();
      }
    });
  }

  messages(phone10: string, limit: number) {
    return this.run((db) =>
      db.messages
        .filter((m) => m.phone10 === phone10)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .slice(-limit),
    );
  }

  insertMessage(message: BotMessage) {
    return this.run((db) => {
      db.messages.push(message);
    });
  }

  hasMessage(waMessageId: string) {
    return this.run((db) => db.messages.some((m) => m.waMessageId === waMessageId));
  }

  lastInboundAt(phone10: string) {
    return this.run((db) => {
      let best: string | null = null;
      let bestMs = Number.NEGATIVE_INFINITY;
      for (const message of db.messages) {
        if (message.phone10 !== phone10 || message.direction !== "in") continue;
        const ms = Date.parse(message.createdAt);
        if (Number.isNaN(ms) || ms < bestMs) continue;
        bestMs = ms;
        best = message.createdAt;
      }
      return best;
    });
  }

  draft(phone10: string) {
    return this.run((db) => db.drafts.find((d) => d.phone10 === phone10) ?? null);
  }

  saveDraft(draft: BotDraft) {
    return this.run((db) => {
      db.drafts = db.drafts.filter((d) => d.phone10 !== draft.phone10);
      db.drafts.push(draft);
    });
  }

  clearDraft(phone10: string) {
    return this.run((db) => {
      db.drafts = db.drafts.filter((d) => d.phone10 !== phone10);
    });
  }

  resetDemo() {
    return this.run((db) => {
      const fresh = buildSeed();
      Object.assign(db, fresh);
      db.profiles = fresh.profiles;
      db.groups = fresh.groups;
      db.members = fresh.members;
      db.expenses = fresh.expenses;
      db.shares = fresh.shares;
      db.activity = fresh.activity;
      db.settlements = fresh.settlements;
      db.approvals = fresh.approvals;
      db.transfers = fresh.transfers;
      db.events = fresh.events;
      db.messages = fresh.messages;
      db.drafts = fresh.drafts;
    });
  }
}
