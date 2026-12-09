import { Suspense } from "react";
import { requireProfile } from "@/lib/auth/current";
import { activityFeed } from "@/lib/service/home";
import { PageSkeleton } from "@/components/page-skeleton";
import { ActivityList } from "../page";

export default function ActividadPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Actividad</h1>
        <p className="text-sm text-muted-foreground">Gastos, pagos y cambios de tus grupos.</p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <ActivityBody />
      </Suspense>
    </div>
  );
}

async function ActivityBody() {
  const items = await activityFeed(await requireProfile());
  return <ActivityList items={items} />;
}
