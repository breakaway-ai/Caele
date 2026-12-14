import { formatPhone } from "@/lib/domain/phone";

/** A person the signed-in user may pick again. No profile or group ids. */
export type PickablePerson = {
  id: string;
  name: string;
  email: string | null;
  phone10: string | null;
};

export function contactLine(person: Pick<PickablePerson, "email" | "phone10">): string {
  const phone = person.phone10 ? formatPhone(person.phone10) : null;
  if (person.email && phone) return `${person.email} · ${phone}`;
  return person.email ?? phone ?? "Sin contacto";
}

function fold(value: string): string {
  return value.trim().toLocaleLowerCase("es").normalize("NFD").replace(/\p{M}/gu, "");
}

/** Name, email, or phone. Accents and spaces in a phone number are ignored. */
export function filterPickablePeople(people: PickablePerson[], query: string): PickablePerson[] {
  const text = fold(query);
  const digits = query.replace(/\D/g, "");
  if (!text) return people;
  return people.filter((person) => {
    if (fold(person.name).includes(text)) return true;
    if (person.email && fold(person.email).includes(text)) return true;
    if (digits.length > 0 && person.phone10?.includes(digits)) return true;
    return false;
  });
}

export function needsContact(fields: { personId: string; email: string; phone: string }): boolean {
  return !fields.personId.trim() && !fields.email.trim() && !fields.phone.trim();
}
