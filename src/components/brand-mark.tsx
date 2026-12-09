import Link from "next/link";
import { cn } from "cn";
import { coinCream, coins } from "@/components/mark-paths";

/** Three coins — emerald, mango, coral — meeting in the middle. No letterform. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={cn("shrink-0", className)} aria-hidden>
      {coins.map((coin) => (
        <g key={coin.fill}>
          <circle cx={coin.cx} cy={coin.cy} r={coin.r} fill={coin.fill} />
          <circle cx={coin.cx} cy={coin.cy} r={coin.r * 0.62} fill={coinCream} />
          <circle cx={coin.cx} cy={coin.cy} r={coin.r * 0.4} fill={coin.fill} />
        </g>
      ))}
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
