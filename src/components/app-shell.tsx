"use client";

import Link from "next/link";
import { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { House, Users, UserRound, Activity, Wallet, type LucideIcon } from "lucide-react";
import { cn } from "cn";
import { logoutAction } from "@/server/actions";
import { PendingButton } from "@/components/pending-button";
import { Wordmark } from "./brand-mark";
import { MotionCues } from "./motion-cues";
import { ThemeToggle } from "./theme-toggle";

const items = [
  { href: "/app", label: "Inicio", icon: House },
  { href: "/app/grupos", label: "Grupos", icon: Users },
  { href: "/app/amigos", label: "Amigos", icon: UserRound },
  { href: "/app/actividad", label: "Actividad", icon: Activity },
  { href: "/app/cuenta", label: "Cuenta", icon: Wallet },
];

function current(pathname: string, href: string) {
  if (href === "/app") return pathname === "/app";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function PendingHint() {
  const { pending } = useLinkStatus();
  return <span className="sr-only">{pending ? "Cargando" : ""}</span>;
}

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  onIntent,
  className,
  iconClassName,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  onIntent: (href: string) => void;
  className: string;
  iconClassName: string;
}) {
  return (
    <Link
      href={href}
      prefetch="auto"
      aria-current={active ? "page" : undefined}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        onIntent(href);
      }}
      className={className}
    >
      <Icon className={iconClassName} />
      {label}
      <PendingHint />
    </Link>
  );
}

export function AppShell({
  greeting,
  asideName,
  children,
}: {
  greeting: ReactNode;
  asideName: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [intent, setIntent] = useState<{ from: string; href: string } | null>(null);
  const path = intent?.from === pathname ? intent.href : pathname;
  const choose = (href: string) => setIntent({ from: pathname, href });
  return (
    <div className="min-h-dvh bg-background md:grid md:grid-cols-[15.5rem_1fr]">
      <aside className="hidden border-r bg-card/70 md:flex md:flex-col md:px-3 md:py-5">
        <Wordmark href="/app" prefetch="auto" className="px-2" />
        <p className="px-3 pb-6 text-xs text-muted-foreground">Cuentas claras</p>
        <nav className="flex flex-1 flex-col gap-1" aria-label="Principal">
          {items.map((item) => {
            const on = current(path, item.href);
            return (
              <NavLink
                key={item.href}
                href={item.href}
                label={item.label}
                icon={item.icon}
                active={on}
                onIntent={choose}
                iconClassName="size-4"
                className={cn(
                  "flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium",
                  on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              />
            );
          })}
        </nav>
        <div className="mt-4 flex flex-col gap-2 px-1">
          <p className="px-2 text-sm text-muted-foreground">{asideName}</p>
          <form action={logoutAction}>
            <PendingButton variant="ghost" className="h-10 w-full justify-start px-2" idle="Cerrar sesión" busy="Saliendo…" />
          </form>
        </div>
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b bg-background/85 px-4 py-3 backdrop-blur md:px-8">
          <Wordmark href="/app" prefetch="auto" size="sm" className="md:hidden" />
          <p className="hidden truncate text-sm text-muted-foreground md:block">{greeting}</p>
          <ThemeToggle />
        </header>
        <main id="contenido" className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-28 md:px-8 md:pb-10">
          <div key={pathname} className="page-enter">
            {children}
          </div>
        </main>
        <MotionCues />
      </div>
      <nav
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t bg-background/95 px-1 py-1 backdrop-blur md:hidden"
        aria-label="Principal"
      >
        {items.map((item) => {
          const on = current(path, item.href);
          return (
            <NavLink
              key={item.href}
              href={item.href}
              label={item.label}
              icon={item.icon}
              active={on}
              onIntent={choose}
              iconClassName="size-5"
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-xl py-2 text-[0.68rem] font-medium",
                on ? "text-primary" : "text-muted-foreground",
              )}
            />
          );
        })}
      </nav>
    </div>
  );
}
