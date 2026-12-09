import Link from "next/link";
import { cn } from "cn";
import {
  coin,
  coinC,
  coral,
  emerald,
  emeraldDeep,
  fingers,
  grooves,
  knuckle,
  mango,
  mangoDeep,
  mangoShadow,
  palmLine,
  placed,
  sparkles,
  streaks,
} from "@/components/mark-paths";

/**
 * A cupped palm, fingers to the left and thumb rising on the right,
 * with a mango coin landing in it. Sparkles and motion streaks stay
 * off at favicon size, where only the palm and the coin read.
 */
export function Mark({ className, detail = false }: { className?: string; detail?: boolean }) {
  return (
    <svg viewBox="0 0 512 512" className={cn("shrink-0", className)} aria-hidden>
      <g transform={placed}>
        {detail
          ? streaks.map((d) => <path key={d} d={d} fill={coral} />)
          : null}
        {detail
          ? sparkles.map(([x1, y1, x2, y2]) => (
              <line
                key={`${x1}-${y1}`}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={mango}
                strokeWidth={9}
                strokeLinecap="round"
              />
            ))
          : null}
        <path d={palmLine} fill="none" stroke={emeraldDeep} strokeWidth={112} strokeLinecap="round" transform="translate(2 16)" />
        <ellipse cx={knuckle.cx + 2} cy={knuckle.cy + 16} rx={knuckle.rx - 6} ry={knuckle.ry - 4} fill={emeraldDeep} />
        <path d={palmLine} fill="none" stroke={emerald} strokeWidth={98} strokeLinecap="round" />
        <ellipse cx={knuckle.cx} cy={knuckle.cy} rx={knuckle.rx} ry={knuckle.ry} fill={emerald} />
        {fingers.map((d) => (
          <path key={d.slice(0, 24)} d={d} fill={emerald} />
        ))}
        <g stroke={emeraldDeep} strokeWidth={13} fill="none" strokeLinecap="round">
          {grooves.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <circle cx={coin.cx} cy={coin.cy} r={coin.r} fill={mango} />
        <path d={coinC} fill="none" stroke={mangoShadow} strokeWidth={16} strokeLinecap="round" transform="translate(1.4 2.6)" />
        <path d={coinC} fill="none" stroke={mangoDeep} strokeWidth={15} strokeLinecap="round" />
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
      className={cn("inline-flex items-center gap-2 font-semibold text-foreground", tone.text, className)}
    >
      <Mark className={tone.icon} />
      <span>
        C<span className="text-mango-paint">á</span>ele
      </span>
    </Link>
  );
}
