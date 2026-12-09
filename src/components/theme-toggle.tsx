"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

function subscribe(onStoreChange: () => void) {
  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

function dark() {
  return document.documentElement.classList.contains("dark");
}

export function ThemeToggle() {
  const isDark = useSyncExternalStore(subscribe, dark, () => false);
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={isDark ? "Usar tema claro" : "Usar tema oscuro"}
      onClick={() => {
        const next = !document.documentElement.classList.contains("dark");
        document.documentElement.classList.toggle("dark", next);
        localStorage.setItem("caele-theme", next ? "dark" : "light");
      }}
    >
      {isDark ? <Sun /> : <Moon />}
    </Button>
  );
}
