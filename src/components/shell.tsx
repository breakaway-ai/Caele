"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Profile } from "@/lib/data/types";

const LINKS = [
  { href: "/app", label: "Inicio" },
  { href: "/app/grupos", label: "Grupos" },
  { href: "/app/actividad", label: "Actividad" },
  { href: "/app/chat", label: "Chat" },
  { href: "/app/cuenta", label: "Tú" },
];

export function Shell({ profile, children }: { profile: Profile; children: React.ReactNode }) {
  const path = usePathname();
  return (
    <div className="mx-auto min-h-dvh w-full max-w-lg pb-24">
      <header className="flex items-center justify-between px-4 pt-4 pb-2">
        <Link href="/app" className="display text-2xl text-noche no-underline">
          Cáele
        </Link>
        <p className="text-sm font-semibold text-tinta-suave">{profile.displayName.split(" ")[0]}</p>
      </header>
      <main id="contenido" className="px-4">
        {children}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-linea bg-papel/95 px-2 py-1 backdrop-blur" aria-label="Principal">
        <ul className="mx-auto flex max-w-lg items-stretch justify-between">
          {LINKS.map((link) => {
            const current = link.href === "/app" ? path === "/app" : path.startsWith(link.href);
            return (
              <li key={link.href}>
                <Link className="nav-link" href={link.href} aria-current={current ? "page" : undefined}>
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
