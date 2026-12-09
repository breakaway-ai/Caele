const COLORS = ["#007247", "#ed9e2f", "#a93622", "#f6f1e4"];

/** Full-screen confetti. The canvas-confetti chunk loads on the first burst. */
export async function burstConfetti(options?: { perSide?: number }) {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { default: confetti } = await import("canvas-confetti");
  const perSide = options?.perSide ?? 80;
  const shared = {
    colors: COLORS,
    disableForReducedMotion: true,
    ticks: 150,
    gravity: 1.05,
    decay: 0.91,
    scalar: 0.95,
    startVelocity: 46,
    zIndex: 80,
  };
  void confetti({ ...shared, particleCount: perSide, angle: 62, spread: 68, origin: { x: 0, y: 0.68 } });
  void confetti({ ...shared, particleCount: perSide, angle: 118, spread: 68, origin: { x: 1, y: 0.68 } });
}
