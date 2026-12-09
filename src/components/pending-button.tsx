"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PendingButton({
  idle,
  busy,
  pending,
  ...props
}: React.ComponentProps<typeof Button> & {
  idle: React.ReactNode;
  busy: string;
  pending?: boolean;
}) {
  const status = useFormStatus();
  const on = Boolean(pending) || status.pending;
  return (
    <Button type="submit" {...props} disabled={on || props.disabled} aria-busy={on}>
      {on ? <Loader2 className="animate-spin" /> : null}
      {on ? busy : idle}
    </Button>
  );
}
