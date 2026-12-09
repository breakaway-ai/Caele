import { useId } from "react";
import Link from "next/link";
import { cn } from "cn";
import { creamPath, creamShift, mangoPath, mangoShift } from "@/components/mark-paths";

export function Mark({ className }: { className?: string }) {
  const filterId = `caele-lift-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 512 512" className={cn("shrink-0", className)} aria-hidden>
      <defs>
        <filter id={filterId} x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="9" stdDeviation="6" floodColor="#04281C" floodOpacity="0.4" />
        </filter>
      </defs>
      <rect width="512" height="512" rx="118" fill="#007247" />
      <g transform="translate(256 256)" filter={`url(#${filterId})`}>
        <path d={mangoPath} fill="#ED9E2F" transform={mangoShift} />
        <path d={creamPath} fill="#F4EFE4" transform={creamShift} />
      </g>
    </svg>
  );
}

const sizes = {
  sm: { icon: "size-8", text: "text-base" },
  md: { icon: "size-9", text: "text-lg" },
  lg: { icon: "size-11", text: "text-2xl" },
} as const;

export function Wordmark({
  href = "/",
  className,
  size = "md",
  prefetch,
}: {
  href?: string;
  className?: string;
  size?: keyof typeof sizes;
  prefetch?: "auto" | boolean | null;
}) {
  const tone = sizes[size];
  return (
    <Link
      href={href}
      prefetch={prefetch}
      className={cn("inline-flex items-center gap-2 font-semibold tracking-tight text-foreground", tone.text, className)}
    >
      <Mark className={tone.icon} />
      Cáele
    </Link>
  );
}
