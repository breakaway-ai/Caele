import { formatMXN } from "@/lib/domain/money";

const INK = ["#e2186a", "#1d3e66", "#0d7a62", "#ff6a3d", "#6b3fa0", "#8a5a2b"];

export function tone(seed: string): string {
  let n = 0;
  for (const char of seed) n = (n + char.charCodeAt(0) * 13) % INK.length;
  return INK[n];
}

export function Avatar({ name, seed }: { name: string; seed: string }) {
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <span
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white"
      style={{ background: tone(seed) }}
      aria-hidden
    >
      {initials}
    </span>
  );
}

export function Money({ cents, tone: kind = "plain" }: { cents: number; tone?: "owe" | "owed" | "plain" }) {
  const color = kind === "owe" ? "text-bugambilia-deep" : kind === "owed" ? "text-jade" : "text-tinta";
  return <span className={`figure ${color}`}>{formatMXN(Math.abs(cents))}</span>;
}

export function ErrorNote({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <p className="alert" role="alert">
      {error}
    </p>
  );
}

export function netLabel(cents: number): { text: string; kind: "owe" | "owed" | "plain" } {
  if (cents < 0) return { text: "debes", kind: "owe" };
  if (cents > 0) return { text: "te deben", kind: "owed" };
  return { text: "a mano", kind: "plain" };
}
