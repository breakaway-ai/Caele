"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import { dataMode } from "@/lib/env";
import { formatMXN, parsePesos } from "@/lib/domain/money";
import type { SplitMode, SplitPart } from "@/lib/domain/split";
import { supabaseServer } from "@/lib/auth/current";
import { currentProfile, requireProfile } from "@/lib/auth/current";
import { createSupabaseProfile, refreshClabe, registerAccount, saveAccount, saveClabe, signInMock, updateName, updatePhone } from "@/lib/service/account";
import { db, isNextRedirect, messageOf } from "@/lib/service/common";
import { removeExpense, saveExpense, type ExpenseInput } from "@/lib/service/expenses";
import { addMember, createGroup, joinByInvite, setSimplify } from "@/lib/service/groups";
import { addFriend, normalizeEmail, readContact } from "@/lib/service/people";
import { debtInContext, recordCash, simulatePaymentFor, startCodi } from "@/lib/service/payments";
import { refreshApp } from "@/lib/service/refresh";
import { toPhone10 } from "@/lib/domain/phone";

export type FormState = { error: string };

async function setSession(userId: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, await createSessionToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
    secure: process.env.NODE_ENV === "production",
  });
}

async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

function inviteOf(formData: FormData) {
  const invite = String(formData.get("invite") ?? "").trim();
  return invite || null;
}

export async function signupAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const name = String(formData.get("name") ?? "");
  const phone = String(formData.get("phone") ?? "");
  const invite = inviteOf(formData);
  try {
    if (dataMode() === "mock") {
      const profile = await registerAccount({ email, password, name, phone });
      if (invite) await joinByInvite(profile, invite);
      await setSession(profile.id);
    } else {
      const normalized = normalizeEmail(email);
      if (!normalized) return { error: "Escribe un correo válido." };
      if (password.length < 8) return { error: "La contraseña necesita al menos 8 caracteres." };
      const phone10 = phone.trim() ? toPhone10(phone) : null;
      if (phone.trim() && !phone10) return { error: "El celular tiene que ser de 10 dígitos." };
      const supabase = await supabaseServer();
      const { data, error } = await supabase.auth.signUp({ email: normalized, password });
      if (error) return { error: error.message };
      if (!data.user) return { error: "No se pudo crear la cuenta." };
      const profile = await createSupabaseProfile({
        id: data.user.id,
        email: normalized,
        name,
        phone10,
      });
      if (invite) await joinByInvite(profile, invite);
      if (!data.session) {
        return { error: "Revisa tu correo para confirmar la cuenta. En el hackatón desactiva Confirm email en Supabase." };
      }
    }
  } catch (error) {
    if (isNextRedirect(error)) throw error;
    return { error: messageOf(error) };
  }
  redirect(invite ? `/unirse/${invite}` : "/app");
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const invite = inviteOf(formData);
  const next = String(formData.get("next") ?? "");
  try {
    if (dataMode() === "mock") {
      const profile = await signInMock(email, password);
      if (invite) await joinByInvite(profile, invite);
      await setSession(profile.id);
    } else {
      const supabase = await supabaseServer();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error || !data.user) return { error: "Correo o contraseña incorrectos." };
      const { db } = await import("@/lib/service/common");
      let profile = await db().profile(data.user.id);
      if (!profile) {
        profile = await createSupabaseProfile({
          id: data.user.id,
          email: data.user.email ?? email,
          name: data.user.email?.split("@")[0] ?? "Sin nombre",
          phone10: null,
        });
      } else {
        const { ensurePerson } = await import("@/lib/service/people");
        await ensurePerson(profile);
      }
      if (invite) await joinByInvite(profile, invite);
    }
  } catch (error) {
    if (isNextRedirect(error)) throw error;
    return { error: messageOf(error) };
  }
  if (next.startsWith("/app") || next.startsWith("/unirse/")) redirect(next);
  redirect("/app");
}

/** Form action for the demo buttons. `loginAction` needs the previous state from useActionState. */
export async function demoLoginAction(formData: FormData) {
  const result = await loginAction({ error: "" }, formData);
  if (result.error) redirect(`/entrar?error=${encodeURIComponent(result.error)}`);
}

export async function logoutAction() {
  if (dataMode() === "mock") await clearSession();
  else {
    const supabase = await supabaseServer();
    await supabase.auth.signOut();
  }
  redirect("/");
}

export async function createGroupAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await requireProfile();
  try {
    const group = await createGroup(profile, String(formData.get("name") ?? ""));
    refreshApp(group.id, "people");
    redirect(`/app/g/${group.id}`);
  } catch (error) {
    if (isNextRedirect(error)) throw error;
    return { error: messageOf(error) };
  }
}

export async function addMemberAction(groupId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await requireProfile();
  try {
    const contact = readContact({
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      phone: String(formData.get("phone") ?? ""),
    });
    await addMember(profile, groupId, contact);
  } catch (error) {
    if (isNextRedirect(error)) throw error;
    return { error: messageOf(error) };
  }
  refreshApp(groupId, "people");
  redirect(`/app/g/${groupId}`);
}

export async function addFriendAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await requireProfile();
  try {
    const contact = readContact({
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      phone: String(formData.get("phone") ?? ""),
    });
    const person = await addFriend(profile, contact);
    refreshApp(null, "people");
    redirect(`/app/amigos/${person.id}`);
  } catch (error) {
    if (isNextRedirect(error)) throw error;
    return { error: messageOf(error) };
  }
}

export async function simplifyAction(groupId: string, simplify: boolean) {
  const profile = await requireProfile();
  await setSimplify(profile, groupId, simplify);
  refreshApp(groupId);
}

export async function expenseAction(expenseId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await requireProfile();
  try {
    const input = await expenseFromForm(formData);
    const expense = await saveExpense(profile, input, expenseId ?? undefined);
    refreshApp(expense.groupId);
    const dest = expense.groupId ? `/app/g/${expense.groupId}` : "/app";
    redirect(`${dest}?aviso=${encodeURIComponent("Gasto guardado")}`);
  } catch (error) {
    if (isNextRedirect(error)) throw error;
    return { error: messageOf(error) };
  }
}

export async function deleteExpenseAction(expenseId: string, back: string) {
  const profile = await requireProfile();
  try {
    await removeExpense(profile, expenseId);
  } catch (error) {
    if (isNextRedirect(error)) throw error;
    redirect(`${back}?error=${encodeURIComponent(messageOf(error))}`);
  }
  refreshApp(groupIdFrom(back));
  redirect(back);
}

export async function settleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await requireProfile();
  try {
    const input = settleFromForm(formData);
    const channel = String(formData.get("channel") ?? "cash");
    if (channel === "cash") {
      const before = await debtInContext(input.groupId, input.debtorPersonId, input.creditorPersonId);
      await recordCash(profile, {
        groupId: input.groupId,
        debtorPersonId: input.debtorPersonId,
        creditorPersonId: input.creditorPersonId,
        amountCents: input.amountCents,
      });
      refreshApp(input.groupId);
      const left = before - input.amountCents;
      const dest = input.groupId ? `/app/g/${input.groupId}` : "/app";
      if (left <= 0) redirect(`${dest}?festejo=1`);
      redirect(`${dest}?aviso=${encodeURIComponent(`Abonaste ${formatMXN(input.amountCents)}, quedan ${formatMXN(left)}`)}`);
    }
    const id = await startCodi(profile, input);
    refreshApp(input.groupId);
    redirect(`/app/pago/${id}`);
  } catch (error) {
    if (isNextRedirect(error)) throw error;
    return { error: messageOf(error) };
  }
}

export async function simulateAction(paymentId: string) {
  const profile = await currentProfile();
  if (!profile) redirect("/entrar");
  try {
    await simulatePaymentFor(profile, paymentId);
  } catch (error) {
    if (isNextRedirect(error)) throw error;
    redirect(`/app/pago/${paymentId}?error=${encodeURIComponent(messageOf(error))}`);
  }
  const payment = await db().payment(paymentId);
  refreshApp(payment?.groupId);
  redirect(`/app/pago/${paymentId}`);
}

export async function profileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await requireProfile();
  try {
    const intent = String(formData.get("intent") ?? "");
    if (intent === "account") {
      await saveAccount(profile, {
        name: String(formData.get("name") ?? ""),
        phone: String(formData.get("phone") ?? ""),
        holder: String(formData.get("holder") ?? ""),
        clabe: String(formData.get("clabe") ?? ""),
      });
    } else if (intent === "name") await updateName(profile, String(formData.get("name") ?? ""));
    else if (intent === "phone") await updatePhone(profile, String(formData.get("phone") ?? ""));
    else if (intent === "clabe") await saveClabe(profile, String(formData.get("holder") ?? ""), String(formData.get("clabe") ?? ""));
    else if (intent === "refresh") await refreshClabe(profile);
    else return { error: "No reconocimos el cambio." };
  } catch (error) {
    if (isNextRedirect(error)) throw error;
    return { error: messageOf(error) };
  }
  refreshApp(null, "account");
  redirect("/app/cuenta?ok=1");
}

function groupIdFrom(back: string) {
  const match = /\/app\/g\/([^/?]+)/.exec(back);
  return match?.[1] ?? null;
}

async function expenseFromForm(formData: FormData): Promise<ExpenseInput> {
  const groupRaw = String(formData.get("groupId") ?? "").trim();
  const amountCents = parsePesos(String(formData.get("amount") ?? ""));
  if (amountCents === null || amountCents <= 0) throw new Error("Escribe un monto válido.");
  const mode = String(formData.get("mode") ?? "equal") as SplitMode;
  if (!["equal", "exact", "percent", "shares"].includes(mode)) throw new Error("Elige cómo se parte.");
  const people = [...formData.keys()]
    .filter((key) => key.startsWith("in_"))
    .map((key) => key.slice(3));
  const involved = people.filter((id) => formData.get(`in_${id}`) === "on");
  const parts: SplitPart[] = involved.map((memberId) => {
    if (mode === "exact") return { memberId, exactCents: parsePesos(String(formData.get(`exact_${memberId}`) ?? "")) ?? -1 };
    if (mode === "percent") return { memberId, percent: Number(String(formData.get(`percent_${memberId}`) ?? "").replace(",", ".")) };
    if (mode === "shares") return { memberId, shares: Number(formData.get(`shares_${memberId}`) ?? "") };
    return { memberId };
  });
  const multi = [...formData.keys()].some((key) => key.startsWith("payerAmount_"));
  const payers = multi
    ? [...formData.keys()]
        .filter((key) => key.startsWith("payerAmount_"))
        .map((key) => ({ personId: key.slice("payerAmount_".length), raw: String(formData.get(key) ?? "") }))
        .filter((row) => row.raw.trim().length > 0)
        .map((row) => ({ personId: row.personId, amountCents: parsePesos(row.raw) ?? -1 }))
    : [{ personId: String(formData.get("payerId") ?? ""), amountCents }];
  const file = formData.get("receipt");
  let receipt: ExpenseInput["receipt"] = null;
  if (file instanceof File && file.size > 0) {
    receipt = { bytes: new Uint8Array(await file.arrayBuffer()), contentType: file.type || "image/jpeg" };
  }
  return {
    groupId: groupRaw || null,
    amountCents,
    description: String(formData.get("description") ?? ""),
    category: String(formData.get("category") ?? "otro"),
    spentOn: String(formData.get("spentOn") ?? ""),
    notes: String(formData.get("notes") ?? "") || null,
    splitMode: mode,
    payers,
    parts,
    receipt,
  };
}

function settleFromForm(formData: FormData) {
  const groupRaw = String(formData.get("groupId") ?? "").trim();
  const fromPesos = parsePesos(String(formData.get("amount") ?? ""));
  const amountCents = fromPesos ?? Number(formData.get("amountCents") ?? "");
  const channel = String(formData.get("channel") ?? "");
  const intent = channel === "codi-request" || String(formData.get("intent") ?? "pay") === "request" ? "request" : "pay";
  return {
    groupId: groupRaw || null,
    debtorPersonId: String(formData.get("debtor") ?? ""),
    creditorPersonId: String(formData.get("creditor") ?? ""),
    amountCents,
    intent: intent as "pay" | "request",
  };
}
