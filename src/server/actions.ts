"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { dataMode, whatsAppMode } from "@/lib/env";
import { parsePesos } from "@/lib/domain/money";
import { toPhone10 } from "@/lib/domain/phone";
import { todayMX } from "@/lib/domain/time";
import type { SplitMode, SplitPart } from "@/lib/domain/split";
import { DEMO_USERS } from "@/lib/data/seed";
import { createSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import { requireProfile, supabaseServer } from "@/lib/auth/current";
import { AppError, db } from "@/lib/service/common";
import { loginWithPassword, refreshClabe, registerProfile, saveClabe } from "@/lib/service/account";
import { addMember, createGroup, removeExpense, saveExpense } from "@/lib/service/groups";
import {
  approveSettlement,
  cancelSettlement,
  proposeSettlement,
  rejectSettlement,
  resendCharges,
  simulatePayment,
} from "@/lib/service/settlements";
import { handleChat } from "@/lib/service/chat";

function authEmail(phone10: string) {
  return `${phone10}@users.caele.app`;
}

async function setMockSession(userId: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, await createSessionToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

function bounce(path: string, error: unknown): never {
  const message = error instanceof AppError ? error.message : "No pudimos completar eso. Intenta otra vez.";
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

export async function signupAction(formData: FormData) {
  const name = String(formData.get("name") ?? "");
  const phone = String(formData.get("phone") ?? "");
  const password = String(formData.get("password") ?? "");
  try {
    if (dataMode() === "mock") {
      const profile = await registerProfile({ displayName: name, phone, password });
      await setMockSession(profile.id);
    } else {
      const phone10 = toPhone10(phone);
      if (!phone10) throw new AppError("Escribe un celular mexicano de 10 dígitos.");
      if (name.trim().length < 2) throw new AppError("¿Cómo te llamas?");
      if (password.length < 8) throw new AppError("La contraseña necesita al menos 8 caracteres.");
      const supabase = await supabaseServer();
      const email = authEmail(phone10);
      const created = await supabase.auth.signUp({ email, password });
      if (created.error) throw new AppError(created.error.message);
      let user = created.data.user;
      if (!created.data.session) {
        const signed = await supabase.auth.signInWithPassword({ email, password });
        if (signed.error || !signed.data.user) {
          throw new AppError("En Supabase desactiva Confirm email, o confirma el correo y vuelve a entrar.");
        }
        user = signed.data.user;
      }
      if (!user) throw new AppError("Supabase no devolvió el usuario.");
      await db().insertProfile({
        id: user.id,
        displayName: name.trim(),
        phone10,
        passwordHash: null,
        accountHolderName: null,
        clabeLast4: null,
        peyBankAccountId: null,
        codiStatus: "none",
        codiError: null,
        createdAt: new Date().toISOString(),
      });
      await db().linkMembers(user.id, phone10);
    }
  } catch (error) {
    bounce("/entrar", error);
  }
  redirect("/app");
}

export async function loginAction(formData: FormData) {
  const phone = String(formData.get("phone") ?? "");
  const password = String(formData.get("password") ?? "");
  try {
    if (dataMode() === "mock") {
      const profile = await loginWithPassword(phone, password);
      await setMockSession(profile.id);
    } else {
      const phone10 = toPhone10(phone);
      if (!phone10) throw new AppError("Escribe un celular mexicano de 10 dígitos.");
      const supabase = await supabaseServer();
      const signed = await supabase.auth.signInWithPassword({ email: authEmail(phone10), password });
      if (signed.error || !signed.data.user) throw new AppError("Celular o contraseña incorrectos.");
      await db().linkMembers(signed.data.user.id, phone10);
    }
  } catch (error) {
    bounce("/entrar", error);
  }
  redirect("/app");
}

export async function demoLoginAction(formData: FormData) {
  if (dataMode() !== "mock") bounce("/entrar", new AppError("El acceso de demo solo existe en modo mock."));
  const id = String(formData.get("id") ?? "");
  if (!DEMO_USERS.some((user) => user.id === id)) bounce("/entrar", new AppError("Esa cuenta de demo no existe."));
  await setMockSession(id);
  redirect("/app");
}

export async function logoutAction() {
  if (dataMode() === "mock") {
    const cookieStore = await cookies();
    cookieStore.delete(SESSION_COOKIE);
  } else {
    const supabase = await supabaseServer();
    await supabase.auth.signOut();
  }
  redirect("/");
}

export async function createGroupAction(formData: FormData) {
  const profile = await requireProfile();
  let id = "";
  try {
    id = await createGroup(profile, String(formData.get("name") ?? ""), String(formData.get("emoji") ?? "💸"));
  } catch (error) {
    bounce("/app/grupos/nuevo", error);
  }
  revalidatePath("/app");
  redirect(`/app/g/${id}`);
}

export async function addMemberAction(formData: FormData) {
  const profile = await requireProfile();
  const groupId = String(formData.get("groupId") ?? "");
  const phone10 = toPhone10(String(formData.get("phone") ?? ""));
  try {
    if (!phone10) throw new AppError("Escribe un celular mexicano de 10 dígitos.");
    await addMember(profile, groupId, String(formData.get("name") ?? ""), phone10);
  } catch (error) {
    bounce(`/app/g/${groupId}`, error);
  }
  revalidatePath(`/app/g/${groupId}`);
  redirect(`/app/g/${groupId}`);
}

export async function saveExpenseAction(formData: FormData) {
  const profile = await requireProfile();
  const groupId = String(formData.get("groupId") ?? "");
  const expenseId = String(formData.get("expenseId") ?? "") || undefined;
  const back = expenseId ? `/app/g/${groupId}/gasto/${expenseId}` : `/app/g/${groupId}/gasto`;
  try {
    const amountCents = parsePesos(String(formData.get("amount") ?? ""));
    if (amountCents === null || amountCents <= 0) throw new AppError("Escribe un monto en pesos, por ejemplo 450 o 89.50.");
    const parts = JSON.parse(String(formData.get("parts") ?? "[]")) as SplitPart[];
    if (!Array.isArray(parts)) throw new AppError("La división no llegó bien.");
    await saveExpense(profile, {
      groupId,
      expenseId,
      payerMemberId: String(formData.get("payerMemberId") ?? ""),
      amountCents,
      description: String(formData.get("description") ?? ""),
      category: String(formData.get("category") ?? "otro"),
      spentOn: String(formData.get("spentOn") ?? todayMX()),
      mode: String(formData.get("mode") ?? "equal") as SplitMode,
      parts,
    });
  } catch (error) {
    bounce(back, error);
  }
  revalidatePath(`/app/g/${groupId}`);
  redirect(`/app/g/${groupId}`);
}

export async function deleteExpenseAction(formData: FormData) {
  const profile = await requireProfile();
  const expenseId = String(formData.get("expenseId") ?? "");
  let groupId = "";
  try {
    groupId = await removeExpense(profile, expenseId);
  } catch (error) {
    bounce("/app", error);
  }
  revalidatePath(`/app/g/${groupId}`);
  redirect(`/app/g/${groupId}`);
}

export async function proposeAction(formData: FormData) {
  const profile = await requireProfile();
  const groupId = String(formData.get("groupId") ?? "");
  let id = "";
  try {
    id = await proposeSettlement(profile, groupId);
  } catch (error) {
    bounce(`/app/g/${groupId}`, error);
  }
  revalidatePath(`/app/g/${groupId}`);
  redirect(`/app/g/${groupId}/resolucion/${id}`);
}

export async function approveAction(formData: FormData) {
  const profile = await requireProfile();
  const settlementId = String(formData.get("settlementId") ?? "");
  try {
    await approveSettlement(profile, settlementId);
  } catch (error) {
    bounce(`/app/g/${String(formData.get("groupId") ?? "")}/resolucion/${settlementId}`, error);
  }
  revalidatePath(`/app/g/${String(formData.get("groupId") ?? "")}/resolucion/${settlementId}`);
  redirect(`/app/g/${String(formData.get("groupId") ?? "")}/resolucion/${settlementId}`);
}

export async function rejectAction(formData: FormData) {
  const profile = await requireProfile();
  const settlementId = String(formData.get("settlementId") ?? "");
  const groupId = String(formData.get("groupId") ?? "");
  try {
    await rejectSettlement(profile, settlementId);
  } catch (error) {
    bounce(`/app/g/${groupId}/resolucion/${settlementId}`, error);
  }
  redirect(`/app/g/${groupId}`);
}

export async function cancelSettlementAction(formData: FormData) {
  const profile = await requireProfile();
  const settlementId = String(formData.get("settlementId") ?? "");
  const groupId = String(formData.get("groupId") ?? "");
  try {
    await cancelSettlement(profile, settlementId);
  } catch (error) {
    bounce(`/app/g/${groupId}/resolucion/${settlementId}`, error);
  }
  redirect(`/app/g/${groupId}`);
}

export async function resendAction(formData: FormData) {
  const profile = await requireProfile();
  const settlementId = String(formData.get("settlementId") ?? "");
  const groupId = String(formData.get("groupId") ?? "");
  try {
    await resendCharges(profile, settlementId);
  } catch (error) {
    bounce(`/app/g/${groupId}/resolucion/${settlementId}`, error);
  }
  redirect(`/app/g/${groupId}/resolucion/${settlementId}`);
}

export async function simulateAction(formData: FormData) {
  const profile = await requireProfile();
  const settlementId = String(formData.get("settlementId") ?? "");
  const groupId = String(formData.get("groupId") ?? "");
  try {
    await db().settlement(settlementId).then(async (settlement) => {
      if (!settlement || settlement.groupId !== groupId) throw new AppError("No encontramos el cobro.");
      const members = await db().members(groupId);
      if (!members.some((member) => member.profileId === profile.id)) throw new AppError("No estás en este grupo.");
    });
    await simulatePayment(String(formData.get("transferId") ?? ""));
  } catch (error) {
    bounce(`/app/g/${groupId}/resolucion/${settlementId}`, error);
  }
  redirect(`/app/g/${groupId}/resolucion/${settlementId}`);
}

export async function clabeAction(formData: FormData) {
  const profile = await requireProfile();
  try {
    await saveClabe(profile, String(formData.get("holder") ?? ""), String(formData.get("clabe") ?? ""));
  } catch (error) {
    bounce("/app/cuenta", error);
  }
  redirect("/app/cuenta");
}

export async function refreshClabeAction() {
  const profile = await requireProfile();
  try {
    await refreshClabe(profile);
  } catch (error) {
    bounce("/app/cuenta", error);
  }
  redirect("/app/cuenta");
}

export async function resetDemoAction() {
  if (dataMode() !== "mock") bounce("/app/cuenta", new AppError("Reiniciar solo existe en modo mock."));
  await db().resetDemo();
  redirect("/entrar");
}

export async function chatAction(formData: FormData) {
  const profile = await requireProfile();
  let phone10 = String(formData.get("phone10") ?? profile.phone10);
  if (phone10 !== profile.phone10) {
    if (whatsAppMode() !== "mock") bounce("/app/chat", new AppError("En vivo, cada quien escribe desde su WhatsApp."));
    const groups = await db().groupsForProfile(profile.id);
    const allowed = new Set<string>();
    for (const group of groups) {
      for (const member of await db().members(group.id)) allowed.add(member.phone10);
    }
    if (!allowed.has(phone10)) phone10 = profile.phone10;
  }
  const ticket = formData.get("ticket") === "1";
  const text = String(formData.get("text") ?? "");
  if (!ticket && text.trim().length === 0) redirect(`/app/chat?as=${phone10}`);
  await handleChat({ phone10, text, sampleTicket: ticket });
  revalidatePath("/app/chat");
  redirect(`/app/chat?as=${phone10}`);
}
