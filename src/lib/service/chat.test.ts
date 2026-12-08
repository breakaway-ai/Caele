import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateText } from "ai";
import { MockRepo } from "@/lib/data/mock-repo";
import { setRepo } from "@/lib/data";
import { formatMXN } from "@/lib/domain/money";
import { groupBooks } from "./common";
import { handleChat } from "./chat";

vi.mock("ai", () => ({
  generateText: vi.fn(),
  Output: { object: (spec: unknown) => spec },
}));

const GROUP = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa10";
const MARCO = "10000000-0000-4000-8000-000000000001";
const MAU = "20000000-0000-4000-8000-000000000002";
const SANTI = "30000000-0000-4000-8000-000000000003";
const PHONE = "5510000001";
const NOW = "2026-12-08T18:00:00.000Z";

const TACOS = "pagué unos tacos, fueron 400 y de esos 289 son solo de mau, lo demás es de santi y mío";
const ZAPATOS = "pagué 623 de una renta de zapatos entre los 3";
const TODOS = "por eso, pagué 623 dividido entre todos";
const QUIENES = "dividido entre marco, santiago y yo";

function modelExpense(output: Record<string, unknown>) {
  vi.mocked(generateText).mockResolvedValueOnce({
    output: {
      reply: "",
      amountPesos: null,
      description: null,
      splitMode: null,
      participants: [],
      ...output,
    },
  } as never);
}

describe("bot de gastos", () => {
  let dir: string;
  let repo: MockRepo;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "caele-chat-"));
    delete process.env.AI_GATEWAY_API_KEY;
    process.env.WHATSAPP_MODE = "mock";
    process.env.DATA_MODE = "mock";
    vi.mocked(generateText).mockReset();
    vi.mocked(generateText).mockRejectedValue(new Error("el modelo no debería llamarse"));
    repo = new MockRepo(path.join(dir, "caele.json"));
    setRepo(repo);
    await repo.insertGroup(
      { id: GROUP, name: "Viaje a huehuetoca", emoji: "🌵", createdBy: MARCO, createdAt: NOW },
      {
        id: MARCO,
        groupId: GROUP,
        profileId: null,
        displayName: "Marco Randu Retana Vargas",
        phone10: PHONE,
        role: "owner",
        createdAt: NOW,
      },
    );
    await repo.insertMember({
      id: MAU,
      groupId: GROUP,
      profileId: null,
      displayName: "mau garcia",
      phone10: "5520000002",
      role: "member",
      createdAt: NOW,
    });
    await repo.insertMember({
      id: SANTI,
      groupId: GROUP,
      profileId: null,
      displayName: "sANTIAGO",
      phone10: "5530000003",
      role: "member",
      createdAt: NOW,
    });
  });

  afterEach(async () => {
    setRepo(null);
    delete process.env.AI_GATEWAY_API_KEY;
    await rm(dir, { recursive: true, force: true });
  });

  async function savedShares() {
    const expenses = await repo.expenses(GROUP);
    expect(expenses).toHaveLength(1);
    const shares = await repo.sharesFor(expenses.map((expense) => expense.id));
    return { expense: expenses[0], shares };
  }

  it("saves the tacos phrase from the phrase reader when there is no model", async () => {
    const confirm = await handleChat({ phone10: PHONE, text: TACOS });
    expect(generateText).not.toHaveBeenCalled();
    expect(confirm).toContain("de tacos en Viaje a huehuetoca");
    expect(confirm).not.toContain("solo de");
    expect(confirm).toContain(`mau garcia: ${formatMXN(28_900)}`);
    expect(confirm).toContain(`sANTIAGO: ${formatMXN(5_550)}`);
    expect(confirm).toContain(`Marco Randu Retana Vargas: ${formatMXN(5_550)}`);

    const saved = await handleChat({ phone10: PHONE, text: "simon" });
    expect(saved).toContain(`mau garcia: ${formatMXN(28_900)}`);
    expect(saved).toContain(`sANTIAGO: ${formatMXN(5_550)}`);
    expect(saved).toContain(`Marco Randu Retana Vargas: ${formatMXN(5_550)}`);

    const { expense, shares } = await savedShares();
    expect(expense.splitMode).toBe("exact");
    expect(expense.description).toBe("tacos");
    expect(expense.amountCents).toBe(40_000);
    expect(expense.payerMemberId).toBe(MARCO);
    const byMember = new Map(shares.map((share) => [share.memberId, share]));
    expect(byMember.get(MAU)?.amountCents).toBe(28_900);
    expect(byMember.get(SANTI)?.amountCents).toBe(5_550);
    expect(byMember.get(MARCO)?.amountCents).toBe(5_550);
    expect(byMember.get(MAU)?.exactCents).toBe(28_900);
    expect(shares.reduce((acc, share) => acc + share.amountCents, 0)).toBe(40_000);

    const books = await groupBooks(GROUP);
    expect(books.nets.get(MARCO)).toBe(34_450);
    expect(books.nets.get(MAU)).toBe(-28_900);
    expect(books.nets.get(SANTI)).toBe(-5_550);
  });

  it("uses a mocked exact split from the model, including a remainder it did not compute", async () => {
    process.env.AI_GATEWAY_API_KEY = "test-key";
    modelExpense({
      action: "expense",
      description: "Tacos",
      amountPesos: 400,
      splitMode: "exact",
      participants: [
        { name: "mau", exactPesos: 289, percent: null, shares: null },
        { name: "santi", exactPesos: null, percent: null, shares: null },
        { name: "yo", exactPesos: null, percent: null, shares: null },
      ],
    });

    const confirm = await handleChat({ phone10: PHONE, text: TACOS });
    expect(generateText).toHaveBeenCalledOnce();
    expect(confirm).toContain("de Tacos en Viaje a huehuetoca");
    expect(confirm).toContain(`mau garcia: ${formatMXN(28_900)}`);
    expect(confirm).toContain(`sANTIAGO: ${formatMXN(5_550)}`);
    expect(confirm).toContain(`Marco Randu Retana Vargas: ${formatMXN(5_550)}`);

    const savedReply = await handleChat({ phone10: PHONE, text: "sí" });
    const confirmLines = confirm.split("\n").filter((line) => line.includes(formatMXN(28_900)) || line.includes(formatMXN(5_550)));
    for (const line of confirmLines) expect(savedReply).toContain(line);

    const { expense, shares } = await savedShares();
    expect(expense.description).toBe("Tacos");
    expect(expense.splitMode).toBe("exact");
    expect(shares.map((share) => share.amountCents).sort((a, b) => a - b)).toEqual([5_550, 5_550, 28_900]);
  });

  it("keeps the phrase reader's exact split when the model answers with an equal split", async () => {
    process.env.AI_GATEWAY_API_KEY = "test-key";
    modelExpense({
      action: "expense",
      description: "Tacos (Mau 289 solo de él; 111 restantes entre Santi y yo)",
      amountPesos: 400,
      splitMode: "equal",
      participants: [
        { name: "Marco", exactPesos: null, percent: null, shares: null },
        { name: "mau garcia", exactPesos: null, percent: null, shares: null },
        { name: "santiago", exactPesos: null, percent: null, shares: null },
      ],
    });

    const confirm = await handleChat({ phone10: PHONE, text: TACOS });
    expect(confirm).toContain("de tacos en Viaje a huehuetoca");
    expect(confirm).not.toContain("solo de");
    expect(confirm).toContain(`mau garcia: ${formatMXN(28_900)}`);
    await handleChat({ phone10: PHONE, text: "simon" });
    const { expense, shares } = await savedShares();
    expect(expense.splitMode).toBe("exact");
    expect(expense.description).toBe("tacos");
    expect(shares.reduce((acc, share) => acc + share.amountCents, 0)).toBe(40_000);
    expect(shares.find((share) => share.memberId === MAU)?.amountCents).toBe(28_900);
  });

  it("ignores a model exact split that contradicts the amount written in the message", async () => {
    process.env.AI_GATEWAY_API_KEY = "test-key";
    modelExpense({
      action: "expense",
      description: "Tacos",
      amountPesos: 400,
      splitMode: "exact",
      participants: [
        { name: "mau", exactPesos: 133.33, percent: null, shares: null },
        { name: "santi", exactPesos: 133.33, percent: null, shares: null },
        { name: "yo", exactPesos: 133.34, percent: null, shares: null },
      ],
    });
    const confirm = await handleChat({ phone10: PHONE, text: TACOS });
    expect(confirm).toContain(`mau garcia: ${formatMXN(28_900)}`);
    expect(confirm).toContain("de tacos");
  });

  it("understands los 3, todos, and a follow-up that dedupes marco and yo", async () => {
    const first = await handleChat({ phone10: PHONE, text: ZAPATOS });
    expect(first).not.toContain("No ubico");
    expect(first).toContain("una renta de zapatos");
    expect(first).toContain(`Marco Randu Retana Vargas: ${formatMXN(20_767)}`);
    expect(first).toContain(`mau garcia: ${formatMXN(20_767)}`);
    expect(first).toContain(`sANTIAGO: ${formatMXN(20_766)}`);
    expect(generateText).not.toHaveBeenCalled();

    const second = await handleChat({ phone10: PHONE, text: TODOS });
    expect(second).not.toContain("No ubico");
    expect(second).toContain("una renta de zapatos");
    expect(second).toContain(`sANTIAGO: ${formatMXN(20_766)}`);

    process.env.AI_GATEWAY_API_KEY = "test-key";
    modelExpense({
      action: "chat",
      reply: "¿De cuánto fue el gasto y en qué fue?",
    });
    const third = await handleChat({ phone10: PHONE, text: QUIENES });
    expect(third).not.toContain("cuánto fue");
    expect(third).toContain("una renta de zapatos");
    expect(third).toContain(formatMXN(62_300));
    expect(third).toContain(`Marco Randu Retana Vargas: ${formatMXN(31_150)}`);
    expect(third).toContain(`sANTIAGO: ${formatMXN(31_150)}`);
    expect(third).not.toContain("mau garcia");
    expect(generateText).not.toHaveBeenCalled();

    const savedReply = await handleChat({ phone10: PHONE, text: "simon" });
    expect(savedReply).toContain(`Marco Randu Retana Vargas: ${formatMXN(31_150)}`);
    expect(savedReply).toContain(`sANTIAGO: ${formatMXN(31_150)}`);
    const { expense, shares } = await savedShares();
    expect(expense.amountCents).toBe(62_300);
    expect(expense.description).toBe("una renta de zapatos");
    expect(expense.splitMode).toBe("equal");
    expect(shares).toHaveLength(2);
    expect(shares.map((share) => share.amountCents).sort((a, b) => a - b)).toEqual([31_150, 31_150]);
    expect(shares.some((share) => share.memberId === MAU)).toBe(false);
  });

  it("keeps the pending draft when the model only hears who is in the split", async () => {
    await handleChat({ phone10: PHONE, text: ZAPATOS });
    process.env.AI_GATEWAY_API_KEY = "test-key";
    modelExpense({
      action: "expense",
      amountPesos: null,
      description: null,
      splitMode: "equal",
      participants: [
        { name: "marco", exactPesos: null, percent: null, shares: null },
        { name: "santiago", exactPesos: null, percent: null, shares: null },
        { name: "yo", exactPesos: null, percent: null, shares: null },
      ],
    });
    const reply = await handleChat({ phone10: PHONE, text: "ya quedó entre Marco, Santiago y yo" });
    expect(generateText).toHaveBeenCalledOnce();
    const prompt = String(vi.mocked(generateText).mock.calls[0]?.[0]?.prompt ?? "");
    expect(prompt).toContain("623");
    expect(prompt).toContain("renta de zapatos");
    expect(reply).toContain("una renta de zapatos");
    expect(reply).toContain(formatMXN(62_300));
    expect(reply).toContain(`Marco Randu Retana Vargas: ${formatMXN(31_150)}`);
    expect(reply).toContain(`sANTIAGO: ${formatMXN(31_150)}`);
    expect(reply).not.toContain("mau garcia");
    await handleChat({ phone10: PHONE, text: "simon" });
    const { shares } = await savedShares();
    expect(shares.map((share) => share.memberId).sort()).toEqual([MARCO, SANTI].sort());
  });

  it("lets todos, el grupo, nosotros and entre todos nosotros mean every member", async () => {
    await handleChat({ phone10: PHONE, text: "pagué 90 de la cena entre mau y yo" });
    for (const phrase of ["todos", "el grupo", "nosotros", "entre todos nosotros"]) {
      const reply = await handleChat({ phone10: PHONE, text: phrase });
      expect(reply).not.toContain("No ubico");
      expect(reply).toContain("mau garcia");
      expect(reply).toContain("sANTIAGO");
      expect(reply).toContain("Marco Randu Retana Vargas");
      expect(reply).toContain("la cena");
    }
  });

  it("saves a partial list and does not pull in someone who was not named", async () => {
    const reply = await handleChat({ phone10: PHONE, text: "pagué 90 de las chelas entre mau y yo" });
    expect(reply).toContain(`mau garcia: ${formatMXN(4_500)}`);
    expect(reply).toContain(`Marco Randu Retana Vargas: ${formatMXN(4_500)}`);
    expect(reply).not.toContain("sANTIAGO");
    await handleChat({ phone10: PHONE, text: "simon" });
    const { shares } = await savedShares();
    expect(shares.map((share) => share.memberId).sort()).toEqual([MAU, MARCO].sort());
  });

  it("saves percent and share splits that only the model can express", async () => {
    process.env.AI_GATEWAY_API_KEY = "test-key";
    modelExpense({
      action: "expense",
      description: "super",
      amountPesos: 10,
      splitMode: "percent",
      participants: [
        { name: "yo", exactPesos: null, percent: 33.33, shares: null },
        { name: "mau", exactPesos: null, percent: 33.33, shares: null },
        { name: "santi", exactPesos: null, percent: 33.34, shares: null },
      ],
    });
    const percentReply = await handleChat({
      phone10: PHONE,
      text: "del super fueron 10, yo 33.33%, mau 33.33% y santi 33.34%",
    });
    expect(percentReply).toContain(`Marco Randu Retana Vargas: ${formatMXN(333)}`);
    expect(percentReply).toContain(`mau garcia: ${formatMXN(333)}`);
    expect(percentReply).toContain(`sANTIAGO: ${formatMXN(334)}`);
    await handleChat({ phone10: PHONE, text: "simon" });
    const percent = await savedShares();
    expect(percent.expense.splitMode).toBe("percent");
    expect(percent.shares.find((share) => share.memberId === SANTI)?.percentBps).toBe(3334);
    expect(percent.shares.find((share) => share.memberId === SANTI)?.amountCents).toBe(334);
    expect(percent.shares.reduce((acc, share) => acc + share.amountCents, 0)).toBe(1_000);

    await repo.softDeleteExpense(percent.expense.id, {
      id: "activity-1",
      groupId: GROUP,
      actorMemberId: MARCO,
      kind: "expense_delete",
      summary: "borrado",
      createdAt: NOW,
    });

    modelExpense({
      action: "expense",
      description: "gasolina",
      amountPesos: 90,
      splitMode: "shares",
      participants: [
        { name: "yo", exactPesos: null, percent: null, shares: 2 },
        { name: "santi", exactPesos: null, percent: null, shares: 1 },
      ],
    });
    const shareReply = await handleChat({
      phone10: PHONE,
      text: "la gasolina yo pongo el doble que santi, fueron 90",
    });
    expect(shareReply).toContain(`Marco Randu Retana Vargas: ${formatMXN(6_000)}`);
    expect(shareReply).toContain(`sANTIAGO: ${formatMXN(3_000)}`);
    expect(shareReply).not.toContain("mau garcia");
    await handleChat({ phone10: PHONE, text: "simon" });
    const weights = await savedShares();
    expect(weights.expense.splitMode).toBe("shares");
    expect(weights.expense.description).toBe("gasolina");
    expect(weights.shares.find((share) => share.memberId === MARCO)?.shareUnits).toBe(2);
    expect(weights.shares.find((share) => share.memberId === SANTI)?.shareUnits).toBe(1);
    expect(weights.shares.find((share) => share.memberId === MARCO)?.amountCents).toBe(6_000);
    expect(weights.shares.some((share) => share.memberId === MAU)).toBe(false);
  });

  it("still confirms a sample ticket and then splits it between everyone", async () => {
    const seen = await handleChat({ phone10: PHONE, text: "", sampleTicket: true });
    expect(seen).toContain(formatMXN(18_600));
    expect(seen).toContain("cuenta del restaurante");
    const reply = await handleChat({ phone10: PHONE, text: "entre todos" });
    expect(reply).toContain("cuenta del restaurante");
    expect(reply).toContain("mau garcia");
    expect(reply).toContain("sANTIAGO");
    expect(reply).not.toContain("partes iguales");
  });

  it("handles los 3 from the phrase reader when the model throws", async () => {
    process.env.AI_GATEWAY_API_KEY = "test-key";
    const reply = await handleChat({ phone10: PHONE, text: "pagué 623 de una renta de zapatos entre los 3" });
    expect(reply).not.toContain("No ubico");
    expect(reply).toContain(formatMXN(20_767));
  });
});
