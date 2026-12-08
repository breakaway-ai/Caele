export type SplitMode = "equal" | "exact" | "percent" | "shares";

export type SplitPart = {
  memberId: string;
  /** Centavos, for mode "exact". */
  exactCents?: number;
  /** Percent 0–100, up to 2 decimals, for mode "percent". Basis points are derived. */
  percent?: number;
  /** Positive weight, for mode "shares". */
  shares?: number;
};

export type ComputedShare = {
  memberId: string;
  amountCents: number;
  exactCents: number | null;
  percentBps: number | null;
  shareUnits: number | null;
};

export class SplitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SplitError";
  }
}

/**
 * Largest-remainder allocation so the parts always sum to `total`.
 * Ties break by member id so the result does not depend on input order.
 */
function allocate(total: number, weights: { memberId: string; weight: number }[]): Map<string, number> {
  const sum = weights.reduce((acc, w) => acc + w.weight, 0);
  if (sum <= 0) throw new SplitError("Las partes tienen que sumar más de cero.");
  const rows = weights.map((w) => {
    const exact = (total * w.weight) / sum;
    const floor = Math.floor(exact);
    return { memberId: w.memberId, floor, frac: exact - floor };
  });
  let remainder = total - rows.reduce((acc, row) => acc + row.floor, 0);
  const order = [...rows].sort((a, b) => b.frac - a.frac || a.memberId.localeCompare(b.memberId));
  const extra = new Map<string, number>();
  for (const row of order) {
    if (remainder <= 0) break;
    extra.set(row.memberId, 1);
    remainder -= 1;
  }
  return new Map(rows.map((row) => [row.memberId, row.floor + (extra.get(row.memberId) ?? 0)]));
}

export function computeShares(amountCents: number, mode: SplitMode, parts: SplitPart[]): ComputedShare[] {
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new SplitError("El monto tiene que ser mayor a cero.");
  }
  if (parts.length === 0) throw new SplitError("Elige al menos una persona.");
  const ids = parts.map((p) => p.memberId);
  if (new Set(ids).size !== ids.length) throw new SplitError("Hay una persona repetida en la división.");

  if (mode === "equal") {
    const amounts = allocate(
      amountCents,
      parts.map((p) => ({ memberId: p.memberId, weight: 1 })),
    );
    return parts.map((p) => ({
      memberId: p.memberId,
      amountCents: amounts.get(p.memberId) ?? 0,
      exactCents: null,
      percentBps: null,
      shareUnits: null,
    }));
  }

  if (mode === "exact") {
    const shares = parts.map((p) => {
      if (p.exactCents === undefined || !Number.isInteger(p.exactCents) || p.exactCents < 0) {
        throw new SplitError("Cada monto exacto tiene que ser cero o más, en centavos.");
      }
      return p.exactCents;
    });
    const sum = shares.reduce((acc, n) => acc + n, 0);
    if (sum !== amountCents) {
      throw new SplitError("Los montos exactos tienen que sumar el total del gasto.");
    }
    return parts.map((p) => ({
      memberId: p.memberId,
      amountCents: p.exactCents ?? 0,
      exactCents: p.exactCents ?? 0,
      percentBps: null,
      shareUnits: null,
    }));
  }

  if (mode === "percent") {
    const bps = parts.map((p) => {
      if (p.percent === undefined || !Number.isFinite(p.percent) || p.percent < 0) {
        throw new SplitError("Cada porcentaje tiene que ser cero o más.");
      }
      const points = Math.round(p.percent * 100);
      if (Math.abs(points / 100 - p.percent) > 0.001) {
        throw new SplitError("Los porcentajes aceptan hasta dos decimales.");
      }
      return points;
    });
    const sum = bps.reduce((acc, n) => acc + n, 0);
    if (sum !== 10_000) throw new SplitError("Los porcentajes tienen que sumar 100.");
    const amounts = allocate(
      amountCents,
      parts.map((p, i) => ({ memberId: p.memberId, weight: bps[i] })),
    );
    return parts.map((p, i) => ({
      memberId: p.memberId,
      amountCents: amounts.get(p.memberId) ?? 0,
      exactCents: null,
      percentBps: bps[i],
      shareUnits: null,
    }));
  }

  const units = parts.map((p) => {
    if (p.shares === undefined || !Number.isInteger(p.shares) || p.shares < 0) {
      throw new SplitError("Las partes tienen que ser números enteros, cero o más.");
    }
    return p.shares;
  });
  if (units.every((n) => n === 0)) throw new SplitError("Alguien tiene que llevar al menos una parte.");
  const amounts = allocate(
    amountCents,
    parts.map((p, i) => ({ memberId: p.memberId, weight: units[i] })),
  );
  return parts.map((p, i) => ({
    memberId: p.memberId,
    amountCents: amounts.get(p.memberId) ?? 0,
    exactCents: null,
    percentBps: null,
    shareUnits: units[i],
  }));
}
