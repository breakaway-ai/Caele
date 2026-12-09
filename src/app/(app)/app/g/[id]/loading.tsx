import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return (
    <>
      <p className="sr-only">Cargando</p>
      <PageSkeleton />
    </>
  );
}
