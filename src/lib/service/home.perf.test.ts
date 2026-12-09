import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { IDS } from "@/lib/data/seed";
import { MockRepo } from "@/lib/data/mock-repo";
import { setRepo } from "@/lib/data";
import { activityFeed, groupDetail, homeFor } from "@/lib/service/home";
import type { Repo } from "@/lib/data/types";

function counting(repo: Repo, calls: string[]) {
  return new Proxy(repo, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== "function") return value;
      return (...args: unknown[]) => {
        calls.push(String(prop));
        return (value as (...a: unknown[]) => unknown).apply(target, args);
      };
    },
  }) as Repo;
}

describe("home reads", () => {
  let dir = "";

  afterEach(async () => {
    setRepo(null);
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it("keeps the seeded balances and does not write on the read path", async () => {
    process.env.DATA_MODE = "mock";
    dir = await mkdtemp(path.join(tmpdir(), "caele-home-"));
    const calls: string[] = [];
    const repo = counting(new MockRepo(path.join(dir, "caele.json")), calls);
    setRepo(repo);
    const profile = await repo.profile(IDS.vale);
    if (!profile) throw new Error("falta la semilla");
    calls.length = 0;

    const home = await homeFor({ ...profile, displayName: "Otro Nombre" });
    expect(home.youOwe).toBe(518275);
    expect(home.owedToYou).toBe(12000);
    expect(home.cards.map((card) => [card.group.name, card.yourCents])).toEqual([
      ["Viaje a Oaxaca", -80800],
      ["Depa", -437475],
      ["Tacos del viernes", 12000],
    ]);
    expect(home.friends.map((friend) => [friend.person.displayName, friend.cents])).toEqual([
      ["Ana Ruiz", -518275],
      ["Luis Ortega", 12000],
      ["Sofi Beltrán", 0],
    ]);
    expect(calls).not.toContain("updatePerson");
    expect(calls).not.toContain("insertPerson");
    expect(calls.filter((call) => call === "members").length).toBe(0);
    expect(calls.filter((call) => call === "membersInGroups").length).toBe(1);
    expect(calls.filter((call) => call === "personByProfile").length).toBeLessThanOrEqual(1);

    calls.length = 0;
    const detail = await groupDetail(profile, IDS.oaxaca);
    expect(detail.group.name).toBe("Viaje a Oaxaca");
    expect(detail.expenses.length).toBeGreaterThan(0);
    expect(detail.people.map((person) => person.displayName).sort()).toEqual(
      ["Ana Ruiz", "Luis Ortega", "Sofi Beltrán", "Vale Mendoza"].sort(),
    );
    expect(calls.filter((call) => call === "expensesInGroups")).toEqual(["expensesInGroups"]);
    expect(calls.filter((call) => call === "members")).toEqual(["members"]);
    expect(calls.filter((call) => call === "people")).toEqual(["people"]);
    expect(calls.filter((call) => call === "payersFor")).toEqual(["payersFor"]);
    expect(calls).not.toContain("updatePerson");

    calls.length = 0;
    const feed = await activityFeed(profile);
    expect(feed.length).toBe(home.activity.length);
    expect(feed.some((item) => item.groupName)).toBe(true);
    expect(calls).toEqual(["personByProfile", "activityFor", "groupsForPerson"]);
  });
});
