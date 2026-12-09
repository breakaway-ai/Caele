import { requireProfile } from "@/lib/auth/current";
import { homeFor } from "@/lib/service/home";
import { ActivityList } from "../page";

export default async function ActividadPage() {
  const profile = await requireProfile();
  const home = await homeFor(profile);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Actividad</h1>
        <p className="text-sm text-muted-foreground">Gastos, pagos y cambios de tus grupos.</p>
      </div>
      <ActivityList items={home.activity} />
    </div>
  );
}
