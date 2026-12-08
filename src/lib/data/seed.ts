import { hashPassword } from "@/lib/auth/passwords";
import { computeShares } from "@/lib/domain/split";
import type { Activity, Db, Expense, Member, Share } from "./types";

export const DEMO_PASSWORD = "caele-demo";

export const IDS = {
  vale: "11111111-1111-4111-8111-111111111111",
  ana: "22222222-2222-4222-8222-222222222222",
  luis: "33333333-3333-4333-8333-333333333333",
  oaxaca: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  depa: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
  valeOax: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
  anaOax: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2",
  luisOax: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3",
  sofiOax: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4",
  valeDepa: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb5",
  anaDepa: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb6",
} as const;

export const DEMO_USERS = [
  { id: IDS.vale, name: "Vale", phone10: "5500000001", fullName: "Vale Mendoza" },
  { id: IDS.ana, name: "Ana", phone10: "5500000002", fullName: "Ana Ruiz" },
  { id: IDS.luis, name: "Luis", phone10: "5500000003", fullName: "Luis Ortega" },
] as const;

const SOFI_PHONE = "5500000004";

function expense(
  partial: Omit<Expense, "createdAt" | "updatedAt" | "deletedAt" | "createdBy"> & { createdBy?: string | null },
  shares: ReturnType<typeof computeShares>,
  at: string,
): { expense: Expense; shares: Share[]; activity: Activity } {
  return {
    expense: {
      ...partial,
      createdBy: partial.createdBy ?? null,
      createdAt: at,
      updatedAt: at,
      deletedAt: null,
    },
    shares: shares.map((share) => ({
      id: crypto.randomUUID(),
      expenseId: partial.id,
      memberId: share.memberId,
      amountCents: share.amountCents,
      exactCents: share.exactCents,
      percentBps: share.percentBps,
      shareUnits: share.shareUnits,
    })),
    activity: {
      id: crypto.randomUUID(),
      groupId: partial.groupId,
      actorMemberId: partial.payerMemberId,
      kind: "expense",
      summary: partial.description,
      createdAt: at,
    },
  };
}

export function buildSeed(now = new Date("2026-12-06T18:00:00.000Z")): Db {
  const passwordHash = hashPassword(DEMO_PASSWORD);
  const created = now.toISOString();
  const oaxMembers: Member[] = [
    member(IDS.valeOax, IDS.oaxaca, IDS.vale, "Vale Mendoza", "5500000001", "owner", created),
    member(IDS.anaOax, IDS.oaxaca, IDS.ana, "Ana Ruiz", "5500000002", "member", created),
    member(IDS.luisOax, IDS.oaxaca, IDS.luis, "Luis Ortega", "5500000003", "member", created),
    member(IDS.sofiOax, IDS.oaxaca, null, "Sofi Beltrán", SOFI_PHONE, "member", created),
  ];
  const depaMembers: Member[] = [
    member(IDS.valeDepa, IDS.depa, IDS.vale, "Vale Mendoza", "5500000001", "owner", created),
    member(IDS.anaDepa, IDS.depa, IDS.ana, "Ana Ruiz", "5500000002", "member", created),
  ];

  const tacos = expense(
    {
      id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
      groupId: IDS.oaxaca,
      payerMemberId: IDS.valeOax,
      amountCents: 45_000,
      description: "Tacos al pastor",
      category: "comida",
      spentOn: "2026-12-01",
      splitMode: "equal",
      createdBy: IDS.vale,
    },
    computeShares(45_000, "equal", [IDS.valeOax, IDS.anaOax, IDS.luisOax].map((memberId) => ({ memberId }))),
    "2026-12-01T20:00:00.000Z",
  );
  const cabana = expense(
    {
      id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc2",
      groupId: IDS.oaxaca,
      payerMemberId: IDS.anaOax,
      amountCents: 240_000,
      description: "Cabaña en Zipolite",
      category: "hospedaje",
      spentOn: "2026-12-02",
      splitMode: "equal",
      createdBy: IDS.ana,
    },
    computeShares(240_000, "equal", oaxMembers.map((m) => ({ memberId: m.id }))),
    "2026-12-02T16:00:00.000Z",
  );
  const gas = expense(
    {
      id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc3",
      groupId: IDS.oaxaca,
      payerMemberId: IDS.luisOax,
      amountCents: 80_000,
      description: "Gasolina de ida",
      category: "transporte",
      spentOn: "2026-12-01",
      splitMode: "shares",
      createdBy: IDS.luis,
    },
    computeShares(80_000, "shares", [
      { memberId: IDS.valeOax, shares: 2 },
      { memberId: IDS.luisOax, shares: 1 },
      { memberId: IDS.anaOax, shares: 1 },
      { memberId: IDS.sofiOax, shares: 0 },
    ]),
    "2026-12-01T15:00:00.000Z",
  );
  const mezcal = expense(
    {
      id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc4",
      groupId: IDS.oaxaca,
      payerMemberId: IDS.sofiOax,
      amountCents: 36_000,
      description: "Mezcal de la noche",
      category: "salidas",
      spentOn: "2026-12-03",
      splitMode: "percent",
      createdBy: null,
    },
    computeShares(36_000, "percent", [
      { memberId: IDS.sofiOax, percent: 10 },
      { memberId: IDS.valeOax, percent: 30 },
      { memberId: IDS.anaOax, percent: 30 },
      { memberId: IDS.luisOax, percent: 30 },
    ]),
    "2026-12-03T23:30:00.000Z",
  );
  const superMarket = expense(
    {
      id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc5",
      groupId: IDS.depa,
      payerMemberId: IDS.valeDepa,
      amountCents: 125_050,
      description: "Súper de la quincena",
      category: "super",
      spentOn: "2026-12-04",
      splitMode: "equal",
      createdBy: IDS.vale,
    },
    computeShares(125_050, "equal", [IDS.valeDepa, IDS.anaDepa].map((memberId) => ({ memberId }))),
    "2026-12-04T19:00:00.000Z",
  );
  const renta = expense(
    {
      id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc6",
      groupId: IDS.depa,
      payerMemberId: IDS.anaDepa,
      amountCents: 900_000,
      description: "Renta de diciembre",
      category: "renta",
      spentOn: "2026-12-05",
      splitMode: "exact",
      createdBy: IDS.ana,
    },
    computeShares(900_000, "exact", [
      { memberId: IDS.valeDepa, exactCents: 500_000 },
      { memberId: IDS.anaDepa, exactCents: 400_000 },
    ]),
    "2026-12-05T12:00:00.000Z",
  );

  const packed = [tacos, cabana, gas, mezcal, superMarket, renta];

  return {
    version: 1,
    profiles: [
      profile(IDS.vale, "Vale Mendoza", "5500000001", passwordHash, "none", null, created),
      profile(IDS.ana, "Ana Ruiz", "5500000002", passwordHash, "active", "mock_ba_ana", created),
      profile(IDS.luis, "Luis Ortega", "5500000003", passwordHash, "none", null, created),
    ],
    groups: [
      { id: IDS.oaxaca, name: "Viaje a Oaxaca", emoji: "🌊", createdBy: IDS.vale, createdAt: created },
      { id: IDS.depa, name: "Depa", emoji: "🏠", createdBy: IDS.vale, createdAt: created },
    ],
    members: [...oaxMembers, ...depaMembers],
    expenses: packed.map((item) => item.expense),
    shares: packed.flatMap((item) => item.shares),
    activity: packed.map((item) => item.activity),
    settlements: [],
    approvals: [],
    transfers: [],
    events: [],
    messages: [],
    drafts: [],
  };
}

function profile(
  id: string,
  displayName: string,
  phone10: string,
  passwordHash: string,
  codiStatus: "none" | "active",
  peyBankAccountId: string | null,
  createdAt: string,
): Db["profiles"][number] {
  return {
    id,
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

function member(
  id: string,
  groupId: string,
  profileId: string | null,
  displayName: string,
  phone10: string,
  role: "owner" | "member",
  createdAt: string,
): Member {
  return { id, groupId, profileId, displayName, phone10, role, createdAt };
}

export function publicProfile(profile: Db["profiles"][number]): import("./types").Profile {
  return {
    id: profile.id,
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
