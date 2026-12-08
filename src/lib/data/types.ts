import type { SplitMode } from "@/lib/domain/split";

export type CodiStatus = "none" | "pending" | "processing" | "active" | "error";

export type Profile = {
  id: string;
  displayName: string;
  phone10: string;
  accountHolderName: string | null;
  clabeLast4: string | null;
  peyBankAccountId: string | null;
  codiStatus: CodiStatus;
  codiError: string | null;
  createdAt: string;
};

export type StoredProfile = Profile & { passwordHash: string | null };

export type Group = {
  id: string;
  name: string;
  emoji: string;
  createdBy: string;
  createdAt: string;
};

export type Member = {
  id: string;
  groupId: string;
  profileId: string | null;
  displayName: string;
  phone10: string;
  role: "owner" | "member";
  createdAt: string;
};

export type Expense = {
  id: string;
  groupId: string;
  payerMemberId: string;
  amountCents: number;
  description: string;
  category: string;
  spentOn: string;
  splitMode: SplitMode;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type Share = {
  id: string;
  expenseId: string;
  memberId: string;
  amountCents: number;
  exactCents: number | null;
  percentBps: number | null;
  shareUnits: number | null;
};

export type Activity = {
  id: string;
  groupId: string;
  actorMemberId: string | null;
  kind: string;
  summary: string;
  createdAt: string;
};

export type SettlementStatus = "proposed" | "collecting" | "settled" | "cancelled" | "expired";

export type Settlement = {
  id: string;
  groupId: string;
  proposedByMemberId: string;
  status: SettlementStatus;
  createdAt: string;
  expiresAt: string;
  settledAt: string | null;
};

export type WhatsAppNoticeStatus = "mock" | "text" | "template" | "failed";

export type Approval = {
  settlementId: string;
  memberId: string;
  status: "pending" | "approved" | "rejected";
  channel: "web" | "whatsapp" | "auto" | null;
  decidedAt: string | null;
  /** How the settlement request reached this person. Null if we never tried. */
  notifyStatus: WhatsAppNoticeStatus | null;
  notifyError: string | null;
};

export type TransferStatus = "pending" | "sent" | "paid" | "expired" | "failed" | "blocked_account";

export type Transfer = {
  id: string;
  settlementId: string;
  debtorMemberId: string;
  creditorMemberId: string;
  amountCents: number;
  chargeCents: number;
  status: TransferStatus;
  peyTransactionId: string | null;
  peyCodiId: string | null;
  peyQrId: string | null;
  qrImage: string | null;
  qrToken: string | null;
  numRef: string;
  bankAccountId: string | null;
  expiresAt: string | null;
  paidAt: string | null;
  trackingKey: string | null;
  failure: string | null;
  /** Last WhatsApp failure for this charge. Null when the notice went out. */
  notifyError: string | null;
};

export type PeyEvent = {
  webhookId: string;
  type: string;
  payload: unknown;
  note: string | null;
  processedAt: string | null;
  createdAt: string;
};

export type BotMessage = {
  id: string;
  phone10: string;
  direction: "in" | "out";
  body: string;
  waMessageId: string | null;
  createdAt: string;
};

export type BotDraft = {
  phone10: string;
  groupId: string | null;
  amountCents: number | null;
  description: string | null;
  participants: string[];
  category: string;
  spentOn: string;
  updatedAt: string;
};

export type Db = {
  version: 1;
  profiles: StoredProfile[];
  groups: Group[];
  members: Member[];
  expenses: Expense[];
  shares: Share[];
  activity: Activity[];
  settlements: Settlement[];
  approvals: Approval[];
  transfers: Transfer[];
  events: PeyEvent[];
  messages: BotMessage[];
  drafts: BotDraft[];
};

export type Repo = {
  profile(id: string): Promise<Profile | null>;
  profileByPhone(phone10: string): Promise<Profile | null>;
  profileByBank(peyBankAccountId: string): Promise<Profile | null>;
  verifyPassword(phone10: string, password: string): Promise<Profile | null>;
  insertProfile(profile: StoredProfile): Promise<void>;
  updateProfile(id: string, patch: Partial<Profile>): Promise<void>;
  linkMembers(profileId: string, phone10: string): Promise<void>;

  group(id: string): Promise<Group | null>;
  groupsForProfile(profileId: string): Promise<Group[]>;
  groupsForPhone(phone10: string): Promise<Group[]>;
  insertGroup(group: Group, owner: Member): Promise<void>;

  members(groupId: string): Promise<Member[]>;
  member(id: string): Promise<Member | null>;
  insertMember(member: Member): Promise<void>;

  expenses(groupId: string): Promise<Expense[]>;
  expense(id: string): Promise<Expense | null>;
  sharesFor(expenseIds: string[]): Promise<Share[]>;
  insertExpense(expense: Expense, shares: Share[], activity: Activity): Promise<void>;
  replaceExpense(expense: Expense, shares: Share[], activity: Activity): Promise<void>;
  softDeleteExpense(id: string, activity: Activity): Promise<void>;
  insertActivity(activity: Activity): Promise<void>;

  activityFor(groupIds: string[], limit: number): Promise<Activity[]>;

  openSettlement(groupId: string): Promise<Settlement | null>;
  settlement(id: string): Promise<Settlement | null>;
  settlements(groupId: string): Promise<Settlement[]>;
  insertSettlement(settlement: Settlement, approvals: Approval[], transfers: Transfer[], activity: Activity): Promise<void>;
  updateSettlement(settlement: Settlement): Promise<void>;
  approvals(settlementId: string): Promise<Approval[]>;
  setApproval(approval: Approval): Promise<void>;
  setApprovalNotice(
    settlementId: string,
    memberId: string,
    status: WhatsAppNoticeStatus,
    error: string | null,
  ): Promise<void>;
  transfers(settlementId: string): Promise<Transfer[]>;
  transfersForGroups(groupIds: string[]): Promise<Transfer[]>;
  transfer(id: string): Promise<Transfer | null>;
  transferByTransaction(transactionId: string): Promise<Transfer | null>;
  transferByQr(qrId: string): Promise<Transfer | null>;
  updateTransfer(transfer: Transfer): Promise<void>;
  setTransferNotice(transferId: string, error: string | null): Promise<void>;

  recordEvent(event: PeyEvent): Promise<boolean>;
  forgetEvent(webhookId: string): Promise<void>;
  noteEvent(webhookId: string, note: string): Promise<void>;

  messages(phone10: string, limit: number): Promise<BotMessage[]>;
  insertMessage(message: BotMessage): Promise<void>;
  hasMessage(waMessageId: string): Promise<boolean>;
  /** When this phone last wrote to the bot. Drives the 24h WhatsApp window. */
  lastInboundAt(phone10: string): Promise<string | null>;
  draft(phone10: string): Promise<BotDraft | null>;
  saveDraft(draft: BotDraft): Promise<void>;
  clearDraft(phone10: string): Promise<void>;

  resetDemo(): Promise<void>;
};
