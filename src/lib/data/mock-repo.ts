import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { checkPassword } from "@/lib/auth/passwords";
import { buildSeed, publicProfile } from "./seed";
import type {
  Activity,
  Db,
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

const FILE = path.join(process.cwd(), ".data", "caele.json");

const emailOf = (value: string | null | undefined) => value?.trim().toLowerCase() ?? null;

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
      if (parsed.version !== 2) throw new Error("version");
      parsed.receipts ??= [];
      parsed.receiptItems ??= [];
      parsed.receiptAssignments ??= [];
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

  private receiptFile(id: string) {
    return path.join(path.dirname(this.file), "receipts", id);
  }

  profile(id: string) {
    return this.run((db) => {
      const found = db.profiles.find((item) => item.id === id);
      return found ? publicProfile(found) : null;
    });
  }

  profileByEmail(email: string) {
    return this.run((db) => {
      const found = db.profiles.find((item) => emailOf(item.email) === emailOf(email));
      return found ? publicProfile(found) : null;
    });
  }

  profileByPhone(phone10: string) {
    return this.run((db) => {
      const found = db.profiles.find((item) => item.phone10 === phone10);
      return found ? publicProfile(found) : null;
    });
  }

  profilesAwaitingCodi() {
    return this.run((db) =>
      db.profiles
        .filter(
          (item) =>
            (item.codiStatus === "pending" || item.codiStatus === "processing") && Boolean(item.peyBankAccountId),
        )
        .map(publicProfile),
    );
  }

  profileByBank(peyBankAccountId: string) {
    return this.run((db) => {
      const found = db.profiles.find((item) => item.peyBankAccountId === peyBankAccountId);
      return found ? publicProfile(found) : null;
    });
  }

  verifyPassword(email: string, password: string) {
    return this.run((db) => {
      const found = db.profiles.find((item) => emailOf(item.email) === emailOf(email));
      if (!found || !checkPassword(password, found.passwordHash)) return null;
      return publicProfile(found);
    });
  }

  insertProfile(profile: StoredProfile) {
    return this.run((db) => {
      if (db.profiles.some((item) => item.id === profile.id || emailOf(item.email) === emailOf(profile.email))) {
        throw new Error("Ese correo ya tiene cuenta.");
      }
      if (profile.phone10 && db.profiles.some((item) => item.phone10 === profile.phone10)) {
        throw new Error("Ese celular ya tiene cuenta.");
      }
      db.profiles.push({ ...profile, email: emailOf(profile.email) ?? profile.email });
    });
  }

  updateProfile(id: string, patch: Partial<Profile>) {
    return this.run((db) => {
      const found = db.profiles.find((item) => item.id === id);
      if (!found) throw new Error("No encontramos la cuenta.");
      Object.assign(found, patch);
      if (patch.email) found.email = emailOf(patch.email) ?? found.email;
    });
  }

  person(id: string) {
    return this.run((db) => db.people.find((item) => item.id === id) ?? null);
  }

  personByProfile(profileId: string) {
    return this.run((db) => db.people.find((item) => item.profileId === profileId) ?? null);
  }

  personByEmail(email: string) {
    return this.run((db) => db.people.find((item) => emailOf(item.email) === emailOf(email)) ?? null);
  }

  personByPhone(phone10: string) {
    return this.run((db) => db.people.find((item) => item.phone10 === phone10) ?? null);
  }

  people(ids: string[]) {
    return this.run((db) => db.people.filter((item) => ids.includes(item.id)));
  }

  insertPerson(person: Person) {
    return this.run((db) => {
      db.people.push({ ...person, email: emailOf(person.email) });
    });
  }

  updatePerson(id: string, patch: Partial<Person>) {
    return this.run((db) => {
      const found = db.people.find((item) => item.id === id);
      if (!found) throw new Error("No encontramos a la persona.");
      Object.assign(found, patch);
      if (patch.email !== undefined) found.email = emailOf(patch.email);
    });
  }

  mergePeople(fromId: string, intoId: string) {
    return this.run((db) => {
      if (fromId === intoId) return;
      const into = db.people.find((item) => item.id === intoId);
      if (!into) throw new Error("No encontramos a la persona.");
      const moveMember = (member: GroupMember) => {
        const clash = db.members.some((item) => item.groupId === member.groupId && item.personId === intoId);
        if (clash) db.members = db.members.filter((item) => item.id !== member.id);
        else member.personId = intoId;
      };
      for (const member of db.members.filter((item) => item.personId === fromId)) moveMember(member);
      const payers = [...db.payers];
      db.payers = [];
      for (const payer of payers) {
        const personId = payer.personId === fromId ? intoId : payer.personId;
        const existing = db.payers.find((item) => item.expenseId === payer.expenseId && item.personId === personId);
        if (existing && existing !== payer) existing.amountCents += payer.amountCents;
        else db.payers.push({ ...payer, personId });
      }
      const shares = [...db.shares];
      db.shares = [];
      for (const share of shares) {
        const personId = share.personId === fromId ? intoId : share.personId;
        const existing = db.shares.find((item) => item.expenseId === share.expenseId && item.personId === personId);
        if (existing) existing.amountCents += share.amountCents;
        else db.shares.push({ ...share, personId });
      }
      for (const payment of db.payments) {
        if (payment.debtorPersonId === fromId) payment.debtorPersonId = intoId;
        if (payment.creditorPersonId === fromId) payment.creditorPersonId = intoId;
      }
      db.payments = db.payments.filter((payment) => payment.debtorPersonId !== payment.creditorPersonId);
      db.friendships = db.friendships
        .map((row) => (row.personId === fromId ? { ...row, personId: intoId } : row))
        .filter((row, index, list) => list.findIndex((item) => item.ownerId === row.ownerId && item.personId === row.personId) === index)
        .filter((row) => db.people.find((item) => item.profileId === row.ownerId)?.id !== row.personId);
      for (const activity of db.activity) {
        if (activity.actorPersonId === fromId) activity.actorPersonId = intoId;
        activity.visiblePersonIds = [...new Set(activity.visiblePersonIds.map((id) => (id === fromId ? intoId : id)))];
      }
      const assignments = [...(db.receiptAssignments ?? [])];
      db.receiptAssignments = [];
      for (const row of assignments) {
        const personId = row.personId === fromId ? intoId : row.personId;
        const existing = db.receiptAssignments.find((item) => item.itemId === row.itemId && item.personId === personId);
        if (!existing) db.receiptAssignments.push({ ...row, personId });
      }
      db.people = db.people.filter((item) => item.id !== fromId);
    });
  }

  friendships(ownerId: string) {
    return this.run((db) => db.friendships.filter((row) => row.ownerId === ownerId));
  }

  friendOwners(personId: string) {
    return this.run((db) => db.friendships.filter((row) => row.personId === personId));
  }

  insertFriendship(row: Friendship) {
    return this.run((db) => {
      if (db.friendships.some((item) => item.ownerId === row.ownerId && item.personId === row.personId)) return;
      db.friendships.push(row);
    });
  }

  group(id: string) {
    return this.run((db) => db.groups.find((item) => item.id === id) ?? null);
  }

  groupByInvite(token: string) {
    return this.run((db) => db.groups.find((item) => item.inviteToken === token) ?? null);
  }

  groupsForPerson(personId: string) {
    return this.run((db) => {
      const ids = new Set(db.members.filter((member) => member.personId === personId).map((member) => member.groupId));
      return db.groups.filter((group) => ids.has(group.id));
    });
  }

  insertGroup(group: Group, owner: GroupMember) {
    return this.run((db) => {
      db.groups.push(group);
      db.members.push(owner);
    });
  }

  updateGroup(group: Group) {
    return this.run((db) => {
      const index = db.groups.findIndex((item) => item.id === group.id);
      if (index < 0) throw new Error("No encontramos el grupo.");
      db.groups[index] = group;
    });
  }

  members(groupId: string) {
    return this.run((db) => db.members.filter((member) => member.groupId === groupId));
  }

  membersInGroups(groupIds: string[]) {
    return this.run((db) => db.members.filter((member) => groupIds.includes(member.groupId)));
  }

  membershipsForPerson(personId: string) {
    return this.run((db) => db.members.filter((member) => member.personId === personId));
  }

  memberInGroup(groupId: string, personId: string) {
    return this.run((db) => db.members.find((member) => member.groupId === groupId && member.personId === personId) ?? null);
  }

  insertMember(member: GroupMember) {
    return this.run((db) => {
      if (db.members.some((item) => item.groupId === member.groupId && item.personId === member.personId)) {
        throw new Error("Esa persona ya está en el grupo.");
      }
      db.members.push(member);
    });
  }

  expensesInGroups(groupIds: string[]) {
    return this.run((db) => db.expenses.filter((expense) => expense.groupId && groupIds.includes(expense.groupId) && !expense.deletedAt));
  }

  expensesLooseFor(personId: string) {
    return this.run((db) => {
      const ids = new Set<string>();
      for (const payer of db.payers) if (payer.personId === personId) ids.add(payer.expenseId);
      for (const share of db.shares) if (share.personId === personId) ids.add(share.expenseId);
      return db.expenses.filter((expense) => expense.groupId === null && !expense.deletedAt && ids.has(expense.id));
    });
  }

  expense(id: string) {
    return this.run((db) => db.expenses.find((item) => item.id === id) ?? null);
  }

  payersFor(expenseIds: string[]) {
    return this.run((db) => db.payers.filter((payer) => expenseIds.includes(payer.expenseId)));
  }

  sharesFor(expenseIds: string[]) {
    return this.run((db) => db.shares.filter((share) => expenseIds.includes(share.expenseId)));
  }

  insertExpense(expense: Expense, payers: Payer[], shares: Share[], activity: Activity) {
    return this.run((db) => {
      db.expenses.push(expense);
      db.payers.push(...payers);
      db.shares.push(...shares);
      db.activity.push(activity);
    });
  }

  replaceExpense(expense: Expense, payers: Payer[], shares: Share[], activity: Activity) {
    return this.run((db) => {
      const index = db.expenses.findIndex((item) => item.id === expense.id);
      if (index < 0) throw new Error("No encontramos el gasto.");
      db.expenses[index] = expense;
      db.payers = db.payers.filter((payer) => payer.expenseId !== expense.id).concat(payers);
      db.shares = db.shares.filter((share) => share.expenseId !== expense.id).concat(shares);
      db.activity.push(activity);
    });
  }

  receiptFor(expenseId: string) {
    return this.run((db) => {
      const header = db.receipts.find((item) => item.expenseId === expenseId);
      if (!header) return null;
      header.extraCents ??= 0;
      const items = db.receiptItems.filter((item) => item.expenseId === expenseId).sort((a, b) => a.position - b.position);
      const ids = new Set(items.map((item) => item.id));
      return {
        header,
        items,
        assignments: db.receiptAssignments.filter((row) => ids.has(row.itemId)),
      };
    });
  }

  replaceReceipt(receipt: { header: Db["receipts"][number]; items: Db["receiptItems"]; assignments: Db["receiptAssignments"] }) {
    return this.run((db) => {
      const previous = new Set(db.receiptItems.filter((item) => item.expenseId === receipt.header.expenseId).map((item) => item.id));
      db.receipts = db.receipts.filter((item) => item.expenseId !== receipt.header.expenseId);
      db.receiptItems = db.receiptItems.filter((item) => item.expenseId !== receipt.header.expenseId);
      db.receiptAssignments = db.receiptAssignments.filter((row) => !previous.has(row.itemId));
      db.receipts.push(receipt.header);
      db.receiptItems.push(...receipt.items);
      db.receiptAssignments.push(...receipt.assignments);
    });
  }

  softDeleteExpense(id: string, activity: Activity) {
    return this.run((db) => {
      const found = db.expenses.find((item) => item.id === id);
      if (!found) throw new Error("No encontramos el gasto.");
      found.deletedAt = activity.createdAt;
      found.updatedAt = activity.createdAt;
      db.activity.push(activity);
    });
  }

  discardExpense(id: string, activityId: string | null) {
    return this.run((db) => {
      const itemIds = new Set(db.receiptItems.filter((item) => item.expenseId === id).map((item) => item.id));
      db.expenses = db.expenses.filter((item) => item.id !== id);
      db.payers = db.payers.filter((item) => item.expenseId !== id);
      db.shares = db.shares.filter((item) => item.expenseId !== id);
      db.receipts = db.receipts.filter((item) => item.expenseId !== id);
      db.receiptItems = db.receiptItems.filter((item) => item.expenseId !== id);
      db.receiptAssignments = db.receiptAssignments.filter((item) => !itemIds.has(item.itemId));
      if (activityId) db.activity = db.activity.filter((item) => item.id !== activityId);
    });
  }

  paymentsForGroups(groupIds: string[]) {
    return this.run((db) => db.payments.filter((payment) => payment.groupId && groupIds.includes(payment.groupId)));
  }

  paymentsLooseFor(personId: string) {
    return this.run((db) =>
      db.payments.filter(
        (payment) => payment.groupId === null && (payment.debtorPersonId === personId || payment.creditorPersonId === personId),
      ),
    );
  }

  payment(id: string) {
    return this.run((db) => db.payments.find((item) => item.id === id) ?? null);
  }

  paymentByTransaction(transactionId: string) {
    return this.run((db) => db.payments.find((item) => item.peyTransactionId === transactionId) ?? null);
  }

  paymentByQr(qrId: string) {
    return this.run((db) => db.payments.find((item) => item.peyQrId === qrId) ?? null);
  }

  insertPayment(payment: Payment) {
    return this.run((db) => {
      db.payments.push(payment);
    });
  }

  updatePayment(payment: Payment) {
    return this.run((db) => {
      const index = db.payments.findIndex((item) => item.id === payment.id);
      if (index < 0) throw new Error("No encontramos el pago.");
      db.payments[index] = payment;
    });
  }

  activityFor(personId: string, limit: number, knownGroupIds?: string[]) {
    return this.run((db) => {
      const groups = new Set(
        knownGroupIds ?? db.members.filter((member) => member.personId === personId).map((member) => member.groupId),
      );
      return db.activity
        .filter((item) => (item.groupId && groups.has(item.groupId)) || item.visiblePersonIds.includes(personId))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit);
    });
  }

  insertActivity(activity: Activity) {
    return this.run((db) => {
      db.activity.push(activity);
    });
  }

  recordEvent(event: PeyEventRow) {
    return this.run((db) => {
      if (db.events.some((item) => item.webhookId === event.webhookId)) return false;
      db.events.push(event);
      return true;
    });
  }

  forgetEvent(webhookId: string) {
    return this.run((db) => {
      db.events = db.events.filter((item) => item.webhookId !== webhookId);
    });
  }

  noteEvent(webhookId: string, note: string) {
    return this.run((db) => {
      const found = db.events.find((item) => item.webhookId === webhookId);
      if (found) {
        found.note = note;
        found.processedAt = new Date().toISOString();
      }
    });
  }

  async saveReceipt(id: string, bytes: Uint8Array, contentType: string) {
    const file = this.receiptFile(id);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, bytes);
    return `local:${id}:${contentType}`;
  }

  async readReceipt(receiptPath: string) {
    const match = /^local:([^:]+):(.+)$/.exec(receiptPath);
    if (!match) return null;
    try {
      const bytes = await readFile(this.receiptFile(match[1]));
      return { bytes, contentType: match[2] };
    } catch {
      return null;
    }
  }
}
