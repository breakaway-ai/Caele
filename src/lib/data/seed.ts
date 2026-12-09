import { hashPassword } from "@/lib/auth/passwords";
import { computeShares } from "@/lib/domain/split";
import type { Activity, Db, Expense, GroupMember, Payer, Person, Share, StoredProfile } from "./types";

export const DEMO_PASSWORD = "caele-demo";

export const IDS = {
  vale: "11111111-1111-4111-8111-111111111111",
  ana: "22222222-2222-4222-8222-222222222222",
  luis: "33333333-3333-4333-8333-333333333333",
  valeP: "44444444-4444-4444-8444-444444444441",
  anaP: "44444444-4444-4444-8444-444444444442",
  luisP: "44444444-4444-4444-8444-444444444443",
  sofiP: "44444444-4444-4444-8444-444444444444",
  oaxaca: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  depa: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
  cena: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
} as const;

export const DEMO_USERS = [
  { id: IDS.vale, personId: IDS.valeP, name: "Vale Mendoza", email: "vale@caele.app", phone10: "5500000001" },
  { id: IDS.ana, personId: IDS.anaP, name: "Ana Ruiz", email: "ana@caele.app", phone10: "5500000002" },
  { id: IDS.luis, personId: IDS.luisP, name: "Luis Ortega", email: "luis@caele.app", phone10: "5500000003" },
] as const;

function expense(
  partial: Omit<Expense, "createdAt" | "updatedAt" | "deletedAt" | "createdBy" | "notes" | "receiptPath"> & {
    createdBy?: string | null;
    notes?: string | null;
  },
  shares: ReturnType<typeof computeShares>,
  payerId: string,
  at: string,
): { expense: Expense; payers: Payer[]; shares: Share[]; activity: Activity } {
  const people = [...new Set([payerId, ...shares.map((share) => share.memberId)])];
  return {
    expense: {
      ...partial,
      notes: partial.notes ?? null,
      receiptPath: null,
      createdBy: partial.createdBy ?? null,
      createdAt: at,
      updatedAt: at,
      deletedAt: null,
    },
    payers: [{ expenseId: partial.id, personId: payerId, amountCents: partial.amountCents }],
    shares: shares.map((share) => ({
      id: crypto.randomUUID(),
      expenseId: partial.id,
      personId: share.memberId,
      amountCents: share.amountCents,
      exactCents: share.exactCents,
      percentBps: share.percentBps,
      shareUnits: share.shareUnits,
    })),
    activity: {
      id: crypto.randomUUID(),
      groupId: partial.groupId,
      actorPersonId: payerId,
      kind: "expense",
      summary: partial.description,
      visiblePersonIds: people,
      createdAt: at,
    },
  };
}

export function buildSeed(now = new Date("2026-12-06T18:00:00.000Z")): Db {
  const passwordHash = hashPassword(DEMO_PASSWORD);
  const created = now.toISOString();
  const oaxacaPeople = [IDS.valeP, IDS.anaP, IDS.luisP, IDS.sofiP];

  const tacos = expense(
    {
      id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
      groupId: IDS.oaxaca,
      amountCents: 45_000,
      description: "Tacos al pastor",
      category: "comida",
      spentOn: "2026-12-01",
      splitMode: "equal",
      createdBy: IDS.vale,
    },
    computeShares(45_000, "equal", [IDS.valeP, IDS.anaP, IDS.luisP].map((memberId) => ({ memberId }))),
    IDS.valeP,
    "2026-12-01T20:00:00.000Z",
  );
  const cabana = expense(
    {
      id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc2",
      groupId: IDS.oaxaca,
      amountCents: 240_000,
      description: "Cabaña en Zipolite",
      category: "hospedaje",
      spentOn: "2026-12-02",
      splitMode: "equal",
      createdBy: IDS.ana,
    },
    computeShares(240_000, "equal", oaxacaPeople.map((memberId) => ({ memberId }))),
    IDS.anaP,
    "2026-12-02T16:00:00.000Z",
  );
  const gas = expense(
    {
      id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc3",
      groupId: IDS.oaxaca,
      amountCents: 80_000,
      description: "Gasolina de ida",
      category: "transporte",
      spentOn: "2026-12-01",
      splitMode: "shares",
      createdBy: IDS.luis,
    },
    computeShares(80_000, "shares", [
      { memberId: IDS.valeP, shares: 2 },
      { memberId: IDS.luisP, shares: 1 },
      { memberId: IDS.anaP, shares: 1 },
      { memberId: IDS.sofiP, shares: 0 },
    ]),
    IDS.luisP,
    "2026-12-01T15:00:00.000Z",
  );
  const mezcal = expense(
    {
      id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc4",
      groupId: IDS.oaxaca,
      amountCents: 36_000,
      description: "Mezcal de la noche",
      category: "salidas",
      spentOn: "2026-12-03",
      splitMode: "percent",
      createdBy: null,
    },
    computeShares(36_000, "percent", [
      { memberId: IDS.sofiP, percent: 10 },
      { memberId: IDS.valeP, percent: 30 },
      { memberId: IDS.anaP, percent: 30 },
      { memberId: IDS.luisP, percent: 30 },
    ]),
    IDS.sofiP,
    "2026-12-03T23:30:00.000Z",
  );
  const superMarket = expense(
    {
      id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc5",
      groupId: IDS.depa,
      amountCents: 125_050,
      description: "Súper de la quincena",
      category: "super",
      spentOn: "2026-12-04",
      splitMode: "equal",
      createdBy: IDS.vale,
    },
    computeShares(125_050, "equal", [IDS.valeP, IDS.anaP].map((memberId) => ({ memberId }))),
    IDS.valeP,
    "2026-12-04T19:00:00.000Z",
  );
  const renta = expense(
    {
      id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc6",
      groupId: IDS.depa,
      amountCents: 900_000,
      description: "Renta de diciembre",
      category: "renta",
      spentOn: "2026-12-05",
      splitMode: "exact",
      createdBy: IDS.ana,
    },
    computeShares(900_000, "exact", [
      { memberId: IDS.valeP, exactCents: 500_000 },
      { memberId: IDS.anaP, exactCents: 400_000 },
    ]),
    IDS.anaP,
    "2026-12-05T12:00:00.000Z",
  );

  const cena = expense(
    {
      id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc7",
      groupId: IDS.cena,
      amountCents: 24_000,
      description: "Tacos del viernes",
      category: "comida",
      spentOn: "2026-12-05",
      splitMode: "equal",
      createdBy: IDS.vale,
    },
    computeShares(24_000, "equal", [IDS.valeP, IDS.luisP].map((memberId) => ({ memberId }))),
    IDS.valeP,
    "2026-12-05T21:00:00.000Z",
  );

  const packed = [tacos, cabana, gas, mezcal, superMarket, renta, cena];
  const people: Person[] = [
    person(IDS.valeP, IDS.vale, "Vale Mendoza", "vale@caele.app", "5500000001", created),
    person(IDS.anaP, IDS.ana, "Ana Ruiz", "ana@caele.app", "5500000002", created),
    person(IDS.luisP, IDS.luis, "Luis Ortega", "luis@caele.app", "5500000003", created),
    person(IDS.sofiP, null, "Sofi Beltrán", "sofi@caele.app", "5500000004", created),
  ];

  return {
    version: 2,
    profiles: [
      profile(IDS.vale, "vale@caele.app", "Vale Mendoza", "5500000001", passwordHash, "none", null, created),
      profile(IDS.ana, "ana@caele.app", "Ana Ruiz", "5500000002", passwordHash, "active", "mock_ba_ana", created),
      profile(IDS.luis, "luis@caele.app", "Luis Ortega", "5500000003", passwordHash, "none", null, created),
    ],
    people,
    friendships: [
      { ownerId: IDS.vale, personId: IDS.anaP, createdAt: created },
      { ownerId: IDS.vale, personId: IDS.luisP, createdAt: created },
      { ownerId: IDS.vale, personId: IDS.sofiP, createdAt: created },
      { ownerId: IDS.ana, personId: IDS.valeP, createdAt: created },
      { ownerId: IDS.ana, personId: IDS.luisP, createdAt: created },
      { ownerId: IDS.ana, personId: IDS.sofiP, createdAt: created },
      { ownerId: IDS.luis, personId: IDS.valeP, createdAt: created },
      { ownerId: IDS.luis, personId: IDS.anaP, createdAt: created },
      { ownerId: IDS.luis, personId: IDS.sofiP, createdAt: created },
    ],
    groups: [
      { id: IDS.oaxaca, name: "Viaje a Oaxaca", createdBy: IDS.vale, simplifyDebts: true, inviteToken: "viaje-oaxaca", createdAt: created },
      { id: IDS.depa, name: "Depa", createdBy: IDS.vale, simplifyDebts: true, inviteToken: "depa-vale", createdAt: created },
      { id: IDS.cena, name: "Tacos del viernes", createdBy: IDS.vale, simplifyDebts: true, inviteToken: "tacos-viernes", createdAt: created },
    ],
    members: [
      member("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1", IDS.oaxaca, IDS.valeP, "owner", created),
      member("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2", IDS.oaxaca, IDS.anaP, "member", created),
      member("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3", IDS.oaxaca, IDS.luisP, "member", created),
      member("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4", IDS.oaxaca, IDS.sofiP, "member", created),
      member("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb5", IDS.depa, IDS.valeP, "owner", created),
      member("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb6", IDS.depa, IDS.anaP, "member", created),
      member("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb7", IDS.cena, IDS.valeP, "owner", created),
      member("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb8", IDS.cena, IDS.luisP, "member", created),
    ],
    expenses: packed.map((item) => item.expense),
    payers: packed.flatMap((item) => item.payers),
    shares: packed.flatMap((item) => item.shares),
    payments: [],
    receipts: [],
    receiptItems: [],
    receiptAssignments: [],
    activity: packed.map((item) => item.activity),
    events: [],
  };
}

function profile(
  id: string,
  email: string,
  displayName: string,
  phone10: string,
  passwordHash: string,
  codiStatus: "none" | "active",
  peyBankAccountId: string | null,
  createdAt: string,
): StoredProfile {
  return {
    id,
    email,
    displayName,
    phone10,
    passwordHash,
    accountHolderName: codiStatus === "active" ? displayName : null,
    clabeLast4: codiStatus === "active" ? "5713" : null,
    peyBankAccountId,
    codiStatus,
    codiError: null,
    createdAt,
  };
}

function person(
  id: string,
  profileId: string | null,
  displayName: string,
  email: string,
  phone10: string,
  createdAt: string,
): Person {
  return { id, profileId, displayName, email, phone10, createdAt };
}

function member(id: string, groupId: string, personId: string, role: "owner" | "member", createdAt: string): GroupMember {
  return { id, groupId, personId, role, createdAt };
}

export function publicProfile(profile: StoredProfile): import("./types").Profile {
  return {
    id: profile.id,
    email: profile.email,
    displayName: profile.displayName,
    phone10: profile.phone10,
    accountHolderName: profile.accountHolderName,
    clabeLast4: profile.clabeLast4,
    peyBankAccountId: profile.peyBankAccountId,
    codiStatus: profile.codiStatus,
    codiError: profile.codiError,
    createdAt: profile.createdAt,
  };
}
