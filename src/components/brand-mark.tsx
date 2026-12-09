import Image from "next/image";
import Link from "next/link";
import { cn } from "cn";

/**
 * The palm sketch, cropped to the hand and the mango coin.
 * Streaks and sparkles stay on the app icons, where there is room for them.
 */
export function Mark({ className }: { className?: string }) {
  return (
    <Image
      src="/brand/mark.png"
      alt=""
      width={96}
      height={96}
      className={cn("shrink-0", className)}
    />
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
