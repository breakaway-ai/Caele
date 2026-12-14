import type { SplitMode } from "@/lib/domain/split";

export type CodiStatus = "none" | "pending" | "processing" | "active" | "error";

export type Profile = {
  id: string;
  email: string;
  displayName: string;
  phone10: string | null;
  accountHolderName: string | null;
  clabeLast4: string | null;
  peyBankAccountId: string | null;
  codiStatus: CodiStatus;
  codiError: string | null;
  createdAt: string;
};

export type StoredProfile = Profile & { passwordHash: string | null };

export type Person = {
  id: string;
  profileId: string | null;
  displayName: string;
  email: string | null;
  phone10: string | null;
  createdAt: string;
};

export type Friendship = {
  ownerId: string;
  personId: string;
  createdAt: string;
};

export type Group = {
  id: string;
  name: string;
  createdBy: string;
  simplifyDebts: boolean;
  inviteToken: string;
  createdAt: string;
};

export type GroupMember = {
  id: string;
  groupId: string;
  personId: string;
  role: "owner" | "member";
  createdAt: string;
};

export type Expense = {
  id: string;
  groupId: string | null;
  amountCents: number;
  description: string;
  category: string;
  spentOn: string;
  notes: string | null;
  receiptPath: string | null;
  splitMode: SplitMode;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type Payer = {
  expenseId: string;
  personId: string;
  amountCents: number;
};

export type Share = {
  id: string;
  expenseId: string;
  personId: string;
  amountCents: number;
  exactCents: number | null;
  percentBps: number | null;
  shareUnits: number | null;
};

export type PaymentStatus = "pending" | "sent" | "paid" | "expired" | "failed" | "blocked_account";

export type Payment = {
  id: string;
  groupId: string | null;
  debtorPersonId: string;
  creditorPersonId: string;
  amountCents: number;
  chargeCents: number;
  method: "codi" | "cash";
  intent: "pay" | "request";
  status: PaymentStatus;
  createdBy: string | null;
  peyTransactionId: string | null;
  peyCodiId: string | null;
  peyQrId: string | null;
  qrImage: string | null;
  qrString: string | null;
  numRef: string;
  bankAccountId: string | null;
  expiresAt: string | null;
  paidAt: string | null;
  trackingKey: string | null;
  failure: string | null;
  createdAt: string;
};

export type AdjustmentMode = "proportional" | "even";

export type ReceiptHeader = {
  expenseId: string;
  merchant: string | null;
  taxCents: number;
  tipCents: number;
  discountCents: number;
  extraCents: number;
  adjustmentMode: AdjustmentMode;
};

export type ReceiptItemRow = {
  id: string;
  expenseId: string;
  position: number;
  name: string;
  quantity: number;
  unitCents: number;
  lineCents: number;
};

export type ReceiptAssignmentRow = {
  itemId: string;
  personId: string;
  units: number | null;
};

export type StoredReceipt = {
  header: ReceiptHeader;
  items: ReceiptItemRow[];
  assignments: ReceiptAssignmentRow[];
};

export type Activity = {
  id: string;
  groupId: string | null;
  actorPersonId: string | null;
  kind: string;
  summary: string;
  visiblePersonIds: string[];
  createdAt: string;
};

export type PeyEventRow = {
  webhookId: string;
  type: string;
  payload: unknown;
  note: string | null;
  processedAt: string | null;
  createdAt: string;
};

export type Db = {
  version: 2;
  profiles: StoredProfile[];
  people: Person[];
  friendships: Friendship[];
  groups: Group[];
  members: GroupMember[];
  expenses: Expense[];
  payers: Payer[];
  shares: Share[];
  payments: Payment[];
  receipts: ReceiptHeader[];
  receiptItems: ReceiptItemRow[];
  receiptAssignments: ReceiptAssignmentRow[];
  activity: Activity[];
  events: PeyEventRow[];
};

export type Repo = {
  profile(id: string): Promise<Profile | null>;
  profileByEmail(email: string): Promise<Profile | null>;
  profileByPhone(phone10: string): Promise<Profile | null>;
  profileByBank(peyBankAccountId: string): Promise<Profile | null>;
  /** Profiles whose CLABE is still PENDING or PROCESSING at pey. */
  profilesAwaitingCodi(): Promise<Profile[]>;
  verifyPassword(email: string, password: string): Promise<Profile | null>;
  insertProfile(profile: StoredProfile): Promise<void>;
  updateProfile(id: string, patch: Partial<Profile>): Promise<void>;

  person(id: string): Promise<Person | null>;
  personByProfile(profileId: string): Promise<Person | null>;
  personByEmail(email: string): Promise<Person | null>;
  personByPhone(phone10: string): Promise<Person | null>;
  people(ids: string[]): Promise<Person[]>;
  insertPerson(person: Person): Promise<void>;
  updatePerson(id: string, patch: Partial<Person>): Promise<void>;
  mergePeople(fromId: string, intoId: string): Promise<void>;

  friendships(ownerId: string): Promise<Friendship[]>;
  friendOwners(personId: string): Promise<Friendship[]>;
  insertFriendship(row: Friendship): Promise<void>;

  group(id: string): Promise<Group | null>;
  groupByInvite(token: string): Promise<Group | null>;
  groupsForPerson(personId: string): Promise<Group[]>;
  insertGroup(group: Group, owner: GroupMember): Promise<void>;
  updateGroup(group: Group): Promise<void>;

  members(groupId: string): Promise<GroupMember[]>;
  membersInGroups(groupIds: string[]): Promise<GroupMember[]>;
  membershipsForPerson(personId: string): Promise<GroupMember[]>;
  memberInGroup(groupId: string, personId: string): Promise<GroupMember | null>;
  insertMember(member: GroupMember): Promise<void>;

  expensesInGroups(groupIds: string[]): Promise<Expense[]>;
  expensesLooseFor(personId: string): Promise<Expense[]>;
  expense(id: string): Promise<Expense | null>;
  payersFor(expenseIds: string[]): Promise<Payer[]>;
  sharesFor(expenseIds: string[]): Promise<Share[]>;
  insertExpense(expense: Expense, payers: Payer[], shares: Share[], activity: Activity): Promise<void>;
  replaceExpense(expense: Expense, payers: Payer[], shares: Share[], activity: Activity): Promise<void>;
  softDeleteExpense(id: string, activity: Activity): Promise<void>;
  /** Removes an expense that never finished saving, including its activity row. */
  discardExpense(id: string, activityId: string | null): Promise<void>;
  receiptFor(expenseId: string): Promise<StoredReceipt | null>;
  replaceReceipt(receipt: StoredReceipt): Promise<void>;

  paymentsForGroups(groupIds: string[]): Promise<Payment[]>;
  paymentsLooseFor(personId: string): Promise<Payment[]>;
  payment(id: string): Promise<Payment | null>;
  paymentByTransaction(transactionId: string): Promise<Payment | null>;
  paymentByQr(qrId: string): Promise<Payment | null>;
  insertPayment(payment: Payment): Promise<void>;
  updatePayment(payment: Payment): Promise<void>;

  activityFor(personId: string, limit: number, knownGroupIds?: string[]): Promise<Activity[]>;
  insertActivity(activity: Activity): Promise<void>;

  recordEvent(event: PeyEventRow): Promise<boolean>;
  forgetEvent(webhookId: string): Promise<void>;
  noteEvent(webhookId: string, note: string): Promise<void>;

  saveReceipt(id: string, bytes: Uint8Array, contentType: string): Promise<string>;
  readReceipt(path: string): Promise<{ bytes: Uint8Array; contentType: string } | null>;
};
