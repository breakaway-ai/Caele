import { hashPassword } from "@/lib/auth/passwords";
import { clabeLast4, normalizeClabe } from "@/lib/domain/clabe";
import { toPhone10 } from "@/lib/domain/phone";
import { getBankAccount, registerBankAccount } from "@/lib/pey/client";
import type { CodiStatus, Profile, StoredProfile } from "@/lib/data/types";
import { AppError, db } from "./common";

const STATUS: Record<string, CodiStatus> = {
  PENDING: "pending",
  PROCESSING: "processing",
  ACTIVE: "active",
  ERROR: "error",
};

export async function registerProfile(input: { displayName: string; phone: string; password: string }): Promise<StoredProfile> {
  const phone10 = toPhone10(input.phone);
  if (!phone10) throw new AppError("Escribe un celular mexicano de 10 dígitos.");
  const name = input.displayName.trim();
  if (name.length < 2) throw new AppError("¿Cómo te llamas?");
  if (input.password.length < 8) throw new AppError("La contraseña necesita al menos 8 caracteres.");
  if (await db().profileByPhone(phone10)) throw new AppError("Ese celular ya tiene cuenta. Entra con él.");
  const profile: StoredProfile = {
    id: crypto.randomUUID(),
    displayName: name,
    phone10,
    passwordHash: hashPassword(input.password),
    accountHolderName: null,
    clabeLast4: null,
    peyBankAccountId: null,
    codiStatus: "none",
    codiError: null,
    createdAt: new Date().toISOString(),
  };
  await db().insertProfile(profile);
  await db().linkMembers(profile.id, phone10);
  return profile;
}

export async function loginWithPassword(phone: string, password: string): Promise<Profile> {
  const phone10 = toPhone10(phone);
  if (!phone10) throw new AppError("Escribe un celular mexicano de 10 dígitos.");
  const profile = await db().verifyPassword(phone10, password);
  if (!profile) throw new AppError("Celular o contraseña incorrectos.");
  await db().linkMembers(profile.id, phone10);
  return profile;
}

export async function saveClabe(profile: Profile, holderName: string, clabe: string) {
  const name = holderName.trim();
  if (name.length < 3) throw new AppError("Escribe el nombre del titular, como aparece en el banco.");
  const normalized = normalizeClabe(clabe);
  if (!normalized) throw new AppError("Esa CLABE no es válida. Revisa los 18 dígitos.");
  const registered = await registerBankAccount({
    alias: `Cáele ${profile.displayName}`.slice(0, 255),
    name,
    clabe: normalized,
  });
  await db().updateProfile(profile.id, {
    accountHolderName: name,
    clabeLast4: clabeLast4(normalized),
    peyBankAccountId: registered.id,
    codiStatus: STATUS[registered.codiStatus] ?? "pending",
    codiError: registered.errorMessage ?? null,
  });
}

export async function refreshClabe(profile: Profile) {
  if (!profile.peyBankAccountId) throw new AppError("Todavía no registras una CLABE.");
  const account = await getBankAccount(profile.peyBankAccountId);
  await db().updateProfile(profile.id, {
    codiStatus: STATUS[account.codiStatus] ?? profile.codiStatus,
    codiError: account.errorMessage ?? null,
  });
}
