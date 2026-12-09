"use server";

import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth/current";
import { parsePesos } from "@/lib/domain/money";
import type { SplitMode, SplitPart } from "@/lib/domain/split";
import { isNextRedirect, messageOf } from "@/lib/service/common";
import { saveItemizedExpense } from "@/lib/service/itemized";
import { refreshApp } from "@/lib/service/refresh";
import type { FormState } from "./actions";

type Payload = {
  merchant?: string;
  description?: string;
  category?: string;
  spentOn?: string;
  notes?: string;
  total?: string;
  tax?: string;
  tip?: string;
  discount?: string;
  service?: string;
  shipping?: string;
  adjustmentMode?: string;
  splitMode?: string;
  payerId?: string;
  items?: { id?: string; name?: string; quantity?: number; line?: string }[];
  assignments?: { itemId?: string; personId?: string; units?: number | null }[];
  involved?: string[];
  exact?: Record<string, string>;
  percent?: Record<string, string>;
  shares?: Record<string, string>;
};

function cents(raw: string | undefined, fallback = 0) {
  if (!raw || !raw.trim()) return fallback;
  const parsed = parsePesos(raw);
  if (parsed === null) throw new Error("Hay un monto que no se lee.");
  return parsed;
}

export async function saveTicketAction(groupId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await requireProfile();
  try {
    const payload = JSON.parse(String(formData.get("payload") ?? "{}")) as Payload;
    const totalCents = cents(payload.total);
    if (totalCents <= 0) return { error: "Escribe el total del ticket." };
    const items = (payload.items ?? []).map((item) => ({
      id: item.id || crypto.randomUUID(),
      name: item.name?.trim() ?? "",
      quantity: Math.max(1, Math.round(Number(item.quantity) || 1)),
      lineCents: cents(item.line),
    }));
    // Draft ids stay on the client. The save mints new primary keys.
    const assignments = (payload.assignments ?? [])
      .filter((row) => row.itemId && row.personId)
      .map((row) => ({
        itemId: row.itemId as string,
        personId: row.personId as string,
        units: row.units === null || row.units === undefined ? null : Math.round(Number(row.units)),
      }));
    const splitMode = payload.splitMode === "itemized" ? "itemized" : (payload.splitMode as SplitMode);
    const involved = payload.involved ?? [];
    const parts: SplitPart[] = involved.map((memberId) => {
      if (splitMode === "exact") return { memberId, exactCents: cents(payload.exact?.[memberId]) };
      if (splitMode === "percent") return { memberId, percent: Number(String(payload.percent?.[memberId] ?? "").replace(",", ".")) };
      if (splitMode === "shares") return { memberId, shares: Number(payload.shares?.[memberId] ?? "") };
      return { memberId };
    });
    const file = formData.get("receipt");
    let receipt: { bytes: Uint8Array; contentType: string } | null = null;
    if (file instanceof File && file.size > 0) {
      receipt = { bytes: new Uint8Array(await file.arrayBuffer()), contentType: file.type || "image/jpeg" };
    }
    const expense = await saveItemizedExpense(profile, {
      groupId,
      merchant: payload.merchant?.trim() || payload.description?.trim() || "Ticket",
      description: payload.description?.trim() || payload.merchant?.trim() || "Ticket",
      category: payload.category || "comida",
      spentOn: payload.spentOn || "",
      notes: payload.notes?.trim() || null,
      totalCents,
      taxCents: cents(payload.tax),
      tipCents: cents(payload.tip),
      discountCents: cents(payload.discount),
      extraCents: cents(payload.service) + cents(payload.shipping),
      adjustmentMode: payload.adjustmentMode === "even" ? "even" : "proportional",
      splitMode,
      payerId: payload.payerId || "",
      items,
      assignments,
      parts,
      receipt,
    });
    refreshApp(groupId);
    redirect(`/app/g/${groupId}/gasto/${expense.id}?aviso=${encodeURIComponent("Gasto guardado")}`);
  } catch (error) {
    if (isNextRedirect(error)) throw error;
    return { error: messageOf(error) };
  }
}
