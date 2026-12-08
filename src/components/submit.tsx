"use client";

import { useFormStatus } from "react-dom";

export function Submit({
  children,
  className = "btn btn-primary",
  pendingLabel = "Un momento…",
}: {
  children: React.ReactNode;
  className?: string;
  pendingLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending} aria-busy={pending}>
      {pending ? pendingLabel : children}
    </button>
  );
}
