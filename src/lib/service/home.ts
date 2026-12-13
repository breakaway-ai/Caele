import type { Group, Person, Profile } from "@/lib/data/types";
import type { SimplifiedTransfer } from "@/lib/domain/debts";
import { db, requireGroupAccess } from "./common";
import { ledger } from "./ledger";
import { reconcileSent } from "./payments";
import { loadPerson } from "./people";

export type FriendLine = {
  person: Person;
  cents: number;
  lines: { cents: number; groupId: string | null; groupName: string | null }[];
};

export type GroupCard = {
  group: Group;
  yourCents: number;
  plan: SimplifiedTransfer[];
  people: Person[];
};

export async function homeFor(profile: Profile) {
  const me = await loadPerson(profile);
  const [groups, friendRows, loose, loosePayments] = await Promise.all([
    db().groupsForPerson(me.id),
    db().friendships(profile.id),
    db().expensesLooseFor(me.id),
    db().paymentsLooseFor(me.id),
  ]);
  const groupIds = groups.map((group) => group.id);
  const [memberships, expenses, rawPayments, activity] = await Promise.all([
    db().membersInGroups(groupIds),
    db().expensesInGroups(groupIds),
    db().paymentsForGroups(groupIds),
    db().activityFor(me.id, 30, groupIds),
  ]);
  const groupPayments = await reconcileSent(rawPayments);
  const expenseIds = [...expenses, ...loose].map((expense) => expense.id);
  const knownIds = [...new Set([me.id, ...memberships.map((member) => member.personId), ...friendRows.map((row) => row.personId)])];
  const [payers, shares, knownPeople] = await Promise.all([
    db().payersFor(expenseIds),
    db().sharesFor(expenseIds),
    db().people(knownIds),
  ]);

  const personIds = new Set<string>(knownIds);
  for (const payer of payers) personIds.add(payer.personId);
  for (const share of shares) personIds.add(share.personId);
  const byId = new Map(knownPeople.map((person) => [person.id, person]));
  const missing = [...personIds].filter((id) => !byId.has(id));
  if (missing.length) {
    for (const person of await db().people(missing)) byId.set(person.id, person);
  }

  const cards: GroupCard[] = groups.map((group) => {
    const members = memberships.filter((member) => member.groupId === group.id);
    const groupExpenses = expenses.filter((expense) => expense.groupId === group.id);
    const ids = new Set(groupExpenses.map((expense) => expense.id));
    const { nets, plan } = ledger({
      partyIds: members.map((member) => member.personId),
      expenses: groupExpenses,
      payers: payers.filter((payer) => ids.has(payer.expenseId)),
      shares: shares.filter((share) => ids.has(share.expenseId)),
      payments: groupPayments.filter((payment) => payment.groupId === group.id),
      simplify: group.simplifyDebts,
    });
    return {
      group,
      yourCents: nets.get(me.id) ?? 0,
      plan,
      people: members.map((member) => byId.get(member.personId)).filter((person): person is Person => !!person),
    };
  });

  const looseIds = new Set(loose.map((expense) => expense.id));
  const looseParties = [
    ...new Set([
      me.id,
      ...payers.filter((payer) => looseIds.has(payer.expenseId)).map((payer) => payer.personId),
      ...shares.filter((share) => looseIds.has(share.expenseId)).map((share) => share.personId),
    ]),
  ];
  const looseLedger = ledger({
    partyIds: looseParties,
    expenses: loose,
    payers: payers.filter((payer) => looseIds.has(payer.expenseId)),
    shares: shares.filter((share) => looseIds.has(share.expenseId)),
    payments: loosePayments,
    simplify: true,
  });

  const friendMap = new Map<string, FriendLine>();
  const touch = (otherId: string) => {
    const person = byId.get(otherId);
    if (!person || otherId === me.id) return null;
    const row = friendMap.get(otherId) ?? { person, cents: 0, lines: [] };
    friendMap.set(otherId, row);
    return row;
  };
  for (const row of friendRows) touch(row.personId);
  const add = (otherId: string, cents: number, groupId: string | null, groupName: string | null) => {
    if (cents === 0) return;
    const row = touch(otherId);
    if (!row) return;
    row.cents += cents;
    row.lines.push({ cents, groupId, groupName });
  };
  for (const card of cards) {
    for (const transfer of card.plan) {
      if (transfer.fromId === me.id) add(transfer.toId, -transfer.amountCents, card.group.id, card.group.name);
      if (transfer.toId === me.id) add(transfer.fromId, transfer.amountCents, card.group.id, card.group.name);
    }
  }
  for (const transfer of looseLedger.plan) {
    if (transfer.fromId === me.id) add(transfer.toId, -transfer.amountCents, null, null);
    if (transfer.toId === me.id) add(transfer.fromId, transfer.amountCents, null, null);
  }

  const friends = [...friendMap.values()].sort((a, b) => Math.abs(b.cents) - Math.abs(a.cents) || a.person.displayName.localeCompare(b.person.displayName, "es"));
  const owedToYou = friends.reduce((acc, friend) => acc + Math.max(0, friend.cents), 0);
  const youOwe = friends.reduce((acc, friend) => acc + Math.max(0, -friend.cents), 0);
  const groupNames = new Map(groups.map((group) => [group.id, group.name]));
  return {
    me,
    profile,
    cards,
    friends,
    owedToYou,
    youOwe,
    activity: activity.map((item) => ({ ...item, groupName: item.groupId ? (groupNames.get(item.groupId) ?? null) : null })),
    people: byId,
    expenses,
    memberships,
  };
}

export async function activityFeed(profile: Profile) {
  const me = await loadPerson(profile);
  const [items, groups] = await Promise.all([db().activityFor(me.id, 30), db().groupsForPerson(me.id)]);
  const names = new Map(groups.map((group) => [group.id, group.name]));
  return items.map((item) => ({ ...item, groupName: item.groupId ? (names.get(item.groupId) ?? null) : null }));
}

export async function groupDetail(profile: Profile, groupId: string) {
  const { person, group } = await requireGroupAccess(profile, groupId);
  const [members, expenses, rawPayments] = await Promise.all([
    db().members(group.id),
    db().expensesInGroups([group.id]),
    db().paymentsForGroups([group.id]),
  ]);
  const payments = await reconcileSent(rawPayments);
  const personIds = [...new Set(members.map((member) => member.personId))];
  const expenseIds = expenses.map((expense) => expense.id);
  const [people, payers, shares] = await Promise.all([
    db().people(personIds),
    db().payersFor(expenseIds),
    db().sharesFor(expenseIds),
  ]);
  const { nets, plan } = ledger({
    partyIds: personIds,
    expenses,
    payers,
    shares,
    payments,
    simplify: group.simplifyDebts,
  });
  return {
    me: person,
    profileId: profile.id,
    group,
    people,
    members,
    expenses: [...expenses].sort((a, b) => b.spentOn.localeCompare(a.spentOn) || b.createdAt.localeCompare(a.createdAt)),
    payments: [...payments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    payers,
    shares,
    card: {
      plan,
      yourCents: nets.get(person.id) ?? 0,
      people,
    },
  };
}
