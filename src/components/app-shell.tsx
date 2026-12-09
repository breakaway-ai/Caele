"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, Users, UserRound, Activity, Wallet } from "lucide-react";
import { cn } from "cn";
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

export function AppShell({ name, children }: { name: string; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-dvh bg-background md:grid md:grid-cols-[15.5rem_1fr]">
      <aside className="hidden border-r bg-card/70 md:flex md:flex-col md:px-3 md:py-5">
        <Link href="/app" className="px-3 text-lg font-semibold tracking-tight">
          Cáele
        </Link>
        <p className="px-3 pb-6 text-xs text-muted-foreground">Cuentas claras</p>
        <nav className="flex flex-1 flex-col gap-1" aria-label="Principal">
          {items.map((item) => {
            const Icon = item.icon;
            const on = current(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium",
                  on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <p className="px-3 text-sm text-muted-foreground">{name}</p>
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-background/85 px-4 py-3 backdrop-blur md:px-8">
          <Link href="/app" className="font-semibold tracking-tight md:hidden">
            Cáele
          </Link>
          <p className="hidden text-sm text-muted-foreground md:block">Hola, {name.split(" ")[0]}</p>
          <ThemeToggle />
        </header>
        <main id="contenido" className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 pb-28 md:px-8 md:pb-10">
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
          const Icon = item.icon;
          const on = current(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={on ? "page" : undefined}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-xl py-2 text-[0.68rem] font-medium",
                on ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Icon className="size-5" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
