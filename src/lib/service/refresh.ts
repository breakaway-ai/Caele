import { revalidatePath } from "next/cache";

/** Drop the cached app pages that show money, so the next navigation is fresh. */
export function refreshApp(groupId?: string | null) {
  revalidatePath("/app");
  revalidatePath("/app/grupos");
  revalidatePath("/app/actividad");
  revalidatePath("/app/amigos");
  revalidatePath("/app/cuenta");
  revalidatePath("/app/saldar");
  if (groupId) revalidatePath(`/app/g/${groupId}`);
}
