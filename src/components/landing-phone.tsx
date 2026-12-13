"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, QrCode } from "lucide-react";
import { Mark } from "@/components/brand-mark";
import { burstConfetti } from "@/components/confetti-burst";
import { formatMXN } from "@/lib/domain/money";

const scenes = ["ticket", "balances", "pay", "done"] as const;
type Scene = (typeof scenes)[number];

const lines = [
  ["2 tacos al pastor", 12_000],
  ["Quesadillas", 8_000],
  ["Agua de horchata", 7_600],
] as const;

export function LandingPhone() {
  const frame = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<Scene>("ticket");
  const sceneRef = useRef<Scene>("ticket");

  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    const stop = () => {
      window.clearInterval(timer);
      timer = 0;
    };
    const start = () => {
      if (timer || media.matches) return;
      timer = window.setInterval(() => {
        setScene((current) => scenes[(scenes.indexOf(current) + 1) % scenes.length]);
      }, 3400);
    };
    const watcher = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) start();
      else stop();
    }, { threshold: 0.45 });
    watcher.observe(node);
    const onMotion = () => {
      if (media.matches) stop();
    };
    media.addEventListener("change", onMotion);
    return () => {
      stop();
      watcher.disconnect();
      media.removeEventListener("change", onMotion);
    };
  }, []);

  useEffect(() => {
    const previous = sceneRef.current;
    sceneRef.current = scene;
    if (previous === "done" || scene !== "done") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    void burstConfetti({ perSide: 54 });
  }, [scene]);

  return (
    <div ref={frame} className="relative mx-auto w-[min(100%,280px)]">
      <div className="phone-live">
        <PhoneChrome>
          {scenes.map((id) => (
            <div
              key={id}
              className={`absolute inset-0 flex flex-col px-3.5 pt-10 pb-3.5 transition-opacity duration-500 ${scene === id ? "opacity-100" : "pointer-events-none opacity-0"}`}
            >
              <SceneBody scene={id} active={scene === id} />
            </div>
          ))}
        </PhoneChrome>
      </div>
      <div className="phone-still">
        <PhoneChrome>
          <div className="absolute inset-0 flex flex-col px-3.5 pt-10 pb-3.5">
            <SceneBody scene="pay" active />
          </div>
        </PhoneChrome>
      </div>
    </div>
  );
}

function PhoneChrome({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[2.1rem] bg-tinta p-2.5 shadow-[0_30px_70px_-36px_rgba(13,45,37,0.7)]" aria-hidden>
      <div className="relative h-[520px] overflow-hidden rounded-[1.65rem] bg-papel text-tinta">
        <div className="absolute top-2 left-1/2 z-10 h-4 w-20 -translate-x-1/2 rounded-full bg-tinta" />
        <div className="absolute inset-x-0 top-0 z-10 flex items-center gap-1.5 px-4 pt-3">
          <Mark className="size-5" />
          <span className="text-[11px] font-semibold">Cáele</span>
        </div>
        {children}
      </div>
    </div>
  );
}

function SceneBody({ scene, active }: { scene: Scene; active: boolean }) {
  if (scene === "ticket") return <TicketScene />;
  if (scene === "balances") return <BalanceScene active={active} />;
  if (scene === "pay") return <PayScene />;
  return <DoneScene />;
}

function TicketScene() {
  return (
    <>
      <p className="text-[10px] font-semibold tracking-wide text-esmeralda uppercase">Ticket</p>
      <h3 className="text-lg font-semibold tracking-tight">Taquería El Pastor</h3>
      <ul className="mt-3 flex flex-col gap-1.5">
        {lines.map(([name, cents]) => (
          <li key={name} className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-[13px]">
            <span>{name}</span>
            <span className="font-semibold tabular-nums">{formatMXN(cents)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-1">
        {["Vale", "Ana", "Luis", "Sofi"].map((name) => (
          <span key={name} className="rounded-full bg-esmeralda/10 px-2 py-0.5 text-[11px] font-medium text-esmeralda">
            {name}
          </span>
        ))}
      </div>
      <div className="mt-auto flex items-center justify-between rounded-2xl bg-esmeralda px-3 py-3 text-crema">
        <span className="text-xs">Cada quien</span>
        <span className="text-base font-semibold tabular-nums">{formatMXN(6_900)}</span>
      </div>
    </>
  );
}

function BalanceScene({ active }: { active: boolean }) {
  const owed = useCount(active, 20_700);
  const owe = useCount(active, 6_900);
  return (
    <>
      <p className="text-[10px] font-semibold tracking-wide text-esmeralda uppercase">Saldos</p>
      <h3 className="text-lg font-semibold tracking-tight">Tu cuenta</h3>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-white p-3">
          <p className="text-[10px] text-tinta/60">Te deben</p>
          <p className="mt-1 text-lg font-semibold text-esmeralda tabular-nums">{formatMXN(owed)}</p>
        </div>
        <div className="rounded-2xl bg-white p-3">
          <p className="text-[10px] text-tinta/60">Debes</p>
          <p className="mt-1 text-lg font-semibold text-coral tabular-nums">{formatMXN(owe)}</p>
        </div>
      </div>
      <ul className="mt-3 flex flex-col gap-1.5 text-[13px]">
        <li className="rounded-xl bg-white px-3 py-2">
          <span className="font-semibold">Ana</span> te debe {formatMXN(6_900)}
        </li>
        <li className="rounded-xl bg-white px-3 py-2">
          <span className="font-semibold">Luis</span> te debe {formatMXN(6_900)}
        </li>
        <li className="rounded-xl bg-white px-3 py-2">
          Le debes a <span className="font-semibold">Sofi</span> {formatMXN(6_900)}
        </li>
      </ul>
    </>
  );
}

function PayScene() {
  return (
    <div className="flex flex-1 flex-col">
      <p className="text-[10px] font-semibold tracking-wide text-esmeralda uppercase">Saldar</p>
      <h3 className="text-lg font-semibold tracking-tight">Viernes de tacos</h3>
      <p className="mt-4 text-sm">
        <span className="font-semibold">Tú</span>
        <span className="text-tinta/70"> le debes a </span>
        <span className="font-semibold">Sofi</span>
      </p>
      <p className="mt-1 text-4xl font-semibold text-coral tabular-nums">{formatMXN(6_900)}</p>
      <div className="mt-auto flex items-center justify-between rounded-2xl bg-esmeralda px-3 py-3.5 text-crema">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <QrCode className="size-4" /> Pagar con CoDi
        </span>
        <span className="text-sm tabular-nums">{formatMXN(6_900)}</span>
      </div>
    </div>
  );
}

function DoneScene() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <span className="grid size-16 place-items-center rounded-full bg-esmeralda text-crema">
        <Check className="size-8" strokeWidth={2.75} />
      </span>
      <p className="mt-4 text-3xl font-semibold tracking-tight">¡Saldado!</p>
      <p className="mt-2 max-w-[14rem] text-sm text-tinta/70">Sofi ya quedó saldada. Si su CLABE sigue en Banxico, el centavo entra a la cuenta de Cáele.</p>
    </div>
  );
}

function useCount(active: boolean, target: number) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const frame = requestAnimationFrame(() => setValue(target));
      return () => cancelAnimationFrame(frame);
    }
    const started = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - started) / 1000);
      setValue(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [active, target]);
  return active ? value : 0;
}
