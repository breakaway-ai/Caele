import { hashPassword } from "@/lib/auth/passwords";
import type { CodiStatus, Profile, StoredProfile } from "@/lib/data/types";
import { clabeLast4, normalizeClabe } from "@/lib/domain/clabe";
import { toPhone10 } from "@/lib/domain/phone";
import { dataMode, peyMode } from "@/lib/env";
import { getBankAccount, registerBankAccount, type RegisteredAccount } from "@/lib/pey/client";
import { AppError, db } from "./common";
import { ensurePerson, normalizeEmail } from "./people";

export function mapStatus(status: RegisteredAccount["codiStatus"]): CodiStatus {
  if (status === "ACTIVE") return "active";
  if (status === "PROCESSING") return "processing";
  if (status === "ERROR") return "error";
  if (status === "PENDING") return "pending";
  return "pending";
}

export async function registerAccount(input: {
  email: string;
  password: string;
  name: string;
  phone: string;
}): Promise<Profile> {
  const email = normalizeEmail(input.email);
  if (!email) throw new AppError("Escribe un correo válido.");
  const name = input.name.trim();
  if (name.length < 2) throw new AppError("Escribe tu nombre.");
  if (input.password.length < 8) throw new AppError("La contraseña necesita al menos 8 caracteres.");
  const phone10 = input.phone.trim() ? toPhone10(input.phone) : null;
  if (input.phone.trim() && !phone10) throw new AppError("El celular tiene que ser de 10 dígitos.");
  if (await db().profileByEmail(email)) throw new AppError("Ese correo ya tiene cuenta.");
  if (phone10 && (await db().profileByPhone(phone10))) throw new AppError("Ese celular ya tiene cuenta.");
  if (dataMode() !== "mock") {
    throw new AppError("El alta con Supabase se hace desde la sesión de Auth.");
  }
  const now = new Date().toISOString();
  const stored: StoredProfile = {
    id: crypto.randomUUID(),
    email,
    displayName: name.slice(0, 80),
    phone10,
    passwordHash: hashPassword(input.password),
    accountHolderName: null,
    clabeLast4: null,
    peyBankAccountId: null,
    codiStatus: "none",
    codiError: null,
    createdAt: now,
  };
  await db().insertProfile(stored);
  const profile = await db().profile(stored.id);
  if (!profile) throw new AppError("No se pudo crear la cuenta.");
  await ensurePerson(profile);
  return profile;
}

export async function createSupabaseProfile(input: {
  id: string;
  email: string;
  name: string;
  phone10: string | null;
}): Promise<Profile> {
  const email = normalizeEmail(input.email);
  if (!email) throw new AppError("Escribe un correo válido.");
  const existing = await db().profile(input.id);
  if (existing) return existing;
  const now = new Date().toISOString();
  await db().insertProfile({
    id: input.id,
    email,
    displayName: input.name.trim().slice(0, 80) || email,
    phone10: input.phone10,
    passwordHash: null,
    accountHolderName: null,
    clabeLast4: null,
    peyBankAccountId: null,
    codiStatus: "none",
    codiError: null,
    createdAt: now,
  });
  const profile = await db().profile(input.id);
  if (!profile) throw new AppError("No se pudo crear la cuenta.");
  await ensurePerson(profile);
  return profile;
}

export async function signInMock(email: string, password: string): Promise<Profile> {
  const profile = await db().verifyPassword(email, password);
  if (!profile) throw new AppError("Correo o contraseña incorrectos.");
  await ensurePerson(profile);
  return profile;
}

export async function updatePhone(profile: Profile, raw: string) {
  const phone10 = toPhone10(raw);
  if (!phone10) throw new AppError("El celular tiene que ser de 10 dígitos.");
  const taken = await db().profileByPhone(phone10);
  if (taken && taken.id !== profile.id) throw new AppError("Ese celular ya tiene cuenta.");
  await db().updateProfile(profile.id, { phone10 });
  const next = await db().profile(profile.id);
  if (next) await ensurePerson(next);
}

export async function updateName(profile: Profile, name: string) {
  const displayName = name.trim();
  if (displayName.length < 2) throw new AppError("Escribe tu nombre.");
  await db().updateProfile(profile.id, { displayName: displayName.slice(0, 80) });
  const next = await db().profile(profile.id);
  if (next) await ensurePerson(next);
}

export async function saveAccount(
  profile: Profile,
  input: { name: string; phone: string; holder: string; clabe: string },
) {
  const displayName = input.name.trim();
  if (displayName.length < 2) throw new AppError("Escribe tu nombre.");
  const phone10 = toPhone10(input.phone);
  if (!phone10) throw new AppError("El celular tiene que ser de 10 dígitos.");
  const taken = await db().profileByPhone(phone10);
  if (taken && taken.id !== profile.id) throw new AppError("Ese celular ya tiene cuenta.");
  const patch: Partial<Profile> = { displayName: displayName.slice(0, 80), phone10 };
  const clabeRaw = input.clabe.trim();
  if (clabeRaw) {
    const normalized = normalizeClabe(clabeRaw);
    if (!normalized) throw new AppError("Revisa la CLABE: son 18 dígitos y el verificador no coincide.");
    const name = input.holder.trim();
    if (name.length < 3) throw new AppError("Escribe el nombre del titular tal como está en el banco.");
    const registered = await registerBankAccount({
      alias: `Caele ${displayName}`.slice(0, 40),
      name: name.slice(0, 80),
      clabe: normalized,
    });
    patch.accountHolderName = name.slice(0, 80);
    patch.clabeLast4 = clabeLast4(normalized);
    patch.peyBankAccountId = registered.id;
    patch.codiStatus = mapStatus(registered.codiStatus);
    patch.codiError = registered.errorMessage ?? null;
  }
  await db().updateProfile(profile.id, patch);
  const next = await db().profile(profile.id);
  if (next) await ensurePerson(next);
}

export async function saveClabe(profile: Profile, holder: string, clabe: string) {
  const normalized = normalizeClabe(clabe);
  if (!normalized) throw new AppError("Revisa la CLABE: son 18 dígitos y el verificador no coincide.");
  const name = holder.trim();
  if (name.length < 3) throw new AppError("Escribe el nombre del titular tal como está en el banco.");
  const registered = await registerBankAccount({
    alias: `Caele ${profile.displayName}`.slice(0, 40),
    name: name.slice(0, 80),
    clabe: normalized,
  });
  await db().updateProfile(profile.id, {
    accountHolderName: name.slice(0, 80),
    clabeLast4: clabeLast4(normalized),
    peyBankAccountId: registered.id,
    codiStatus: mapStatus(registered.codiStatus),
    codiError: mapStatus(registered.codiStatus) === "error" ? "Revisa tu CLABE y regístrala otra vez." : null,
  });
}

const refreshedAt = new Map<string, number>();
const REFRESH_GAP_MS = 3 * 60 * 1000;

/** Asks pey for the CLABE status, at most once every few minutes per account. */
export async function refreshClabeOnView(profile: Profile): Promise<Profile> {
  if (peyMode() !== "live" || !profile.peyBankAccountId) return profile;
  if (!profile.peyBankAccountId.startsWith("mock_")) {
    const last = refreshedAt.get(profile.id) ?? 0;
    if (Date.now() - last < REFRESH_GAP_MS) return profile;
    refreshedAt.set(profile.id, Date.now());
  }
  try {
    await refreshClabe(profile);
  } catch (error) {
    console.error("[pey] no se pudo consultar la CLABE", error);
    return profile;
  }
  return (await db().profile(profile.id)) ?? profile;
}

/** Polls pey for every CLABE still pending or processing. A no-op in mock mode. */
export async function syncClabeStatuses(): Promise<{ checked: number; activated: number; errored: number }> {
  if (peyMode() === "mock") return { checked: 0, activated: 0, errored: 0 };
  const waiting = (await db().profilesAwaitingCodi()).filter(
    (profile) => profile.peyBankAccountId && !profile.peyBankAccountId.startsWith("mock_"),
  );
  let activated = 0;
  let errored = 0;
  for (const profile of waiting) {
    try {
      const account = await getBankAccount(profile.peyBankAccountId!);
      const status = mapStatus(account.codiStatus);
      await db().updateProfile(profile.id, {
        codiStatus: status,
        codiError: status === "error" ? "Revisa tu CLABE y regístrala otra vez." : null,
      });
      if (status === "active") activated += 1;
      if (status === "error") errored += 1;
    } catch (error) {
      console.error(`[pey] no se pudo consultar la CLABE de ${profile.id}`, error);
    }
  }
  return { checked: waiting.length, activated, errored };
}

export async function refreshClabe(profile: Profile) {
  if (!profile.peyBankAccountId) return;
  if (peyMode() === "live" && profile.peyBankAccountId.startsWith("mock_")) {
    await db().updateProfile(profile.id, {
      peyBankAccountId: null,
      codiStatus: "none",
      codiError: "Vuelve a registrar tu CLABE para recibir en tu banco.",
    });
    return;
  }
  const account = await getBankAccount(profile.peyBankAccountId);
  const status = mapStatus(account.codiStatus);
  await db().updateProfile(profile.id, {
    codiStatus: status,
    codiError: status === "error" ? "Revisa tu CLABE y regístrala otra vez." : null,
  });
}
