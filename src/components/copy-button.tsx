"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function CopyButton({ value, label, doneLabel = "¡Enlace copiado!" }: { value: string; label: string; doneLabel?: string }) {
  const [done, setDone] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-11"
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        }}
      >
        {done ? doneLabel : label}
      </Button>
      {done ? (
        <p role="status" className="fixed bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-lg">
          {doneLabel}
        </p>
      ) : null}
    </>
  );
}
