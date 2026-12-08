import Link from "next/link";
import { notFound } from "next/navigation";
import { ExpenseForm } from "@/components/expense-form";
import { ErrorNote } from "@/components/ui";
import { requireProfile } from "@/lib/auth/current";
import { AppError } from "@/lib/service/common";
import { groupDetail } from "@/lib/service/groups";

export default async function NuevoGastoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const profile = await requireProfile();
  let detail;
  try {
    detail = await groupDetail(profile, id);
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }
  if (!detail.yourMemberId) notFound();
  return (
    <div className="grid gap-4">
      <Link className="text-sm font-bold" href={`/app/g/${id}`}>
        ← {detail.group.name}
      </Link>
      <h1 className="display text-4xl">Nuevo gasto</h1>
      <ErrorNote error={query.error} />
      <ExpenseForm
        groupId={id}
        yourMemberId={detail.yourMemberId}
        members={detail.members.map((member) => ({ id: member.id, name: member.displayName }))}
      />
    </div>
  );
}
