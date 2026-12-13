import { revalidatePath } from "next/cache";

/** Drop only the cached pages the change can affect. */
export function refreshApp(groupId?: string | null, scope: "money" | "people" | "account" = "money") {
  if (scope === "money") {
    revalidatePath("/app");
    revalidatePath("/app/actividad");
    revalidatePath("/app/saldar");
    if (groupId) revalidatePath(`/app/g/${groupId}`);
    return;
  }
  if (scope === "people") {
    revalidatePath("/app");
    revalidatePath("/app/grupos");
    revalidatePath("/app/amigos");
    if (groupId) revalidatePath(`/app/g/${groupId}`);
    return;
  }
  revalidatePath("/app");
  revalidatePath("/app/cuenta");
}
