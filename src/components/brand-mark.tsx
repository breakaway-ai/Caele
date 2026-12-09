import Link from "next/link";
import { cn } from "cn";
import { coin, cream, mango, strokes } from "@/components/mark-paths";

/** An open palm, thumb out, with a mango coin landing in it. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={cn("shrink-0", className)} aria-hidden>
      {strokes.map((stroke) => (
        <line
          key={`${stroke.x1}-${stroke.y1}-${stroke.color}`}
          x1={stroke.x1}
          y1={stroke.y1}
          x2={stroke.x2}
          y2={stroke.y2}
          stroke={stroke.color}
          strokeWidth={stroke.w}
          strokeLinecap="round"
        />
      ))}
      <circle cx={coin.cx} cy={coin.cy} r={coin.r} fill={mango} />
      <circle cx={coin.cx} cy={coin.cy} r={coin.r * 0.58} fill={cream} />
      <circle cx={coin.cx} cy={coin.cy} r={coin.r * 0.32} fill={mango} />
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
      className={cn("inline-flex items-center gap-2 font-semibold text-foreground", tone.text, className)}
    >
      <Mark className={tone.icon} />
      <span>
        C<span className="text-mango-paint">á</span>ele
      </span>
    </Link>
  );
}
