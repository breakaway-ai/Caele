"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import { initials } from "@/components/expense-form-model";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatPhone } from "@/lib/domain/phone";
import { contactLine, filterPickablePeople, type PickablePerson } from "@/lib/people/pick";
import { cn } from "cn";

export function PersonDraftFields({
  people,
  idPrefix,
  active,
}: {
  people: PickablePerson[];
  idPrefix: string;
  /** When the dialog opens, focus the search. Closing it clears the draft. */
  active?: boolean;
}) {
  const [picked, setPicked] = useState<PickablePerson | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [query, setQuery] = useState("");
  const [listOpen, setListOpen] = useState(people.length > 0);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const seenOpen = useRef(false);
  const listId = useId();
  const searchId = fieldId(idPrefix, "search");
  const filtered = filterPickablePeople(people, query);
  const safeIndex = filtered.length === 0 ? 0 : Math.min(activeIndex, filtered.length - 1);
  const locked = picked !== null;

  useEffect(() => {
    if (!listOpen) return;
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setListOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [listOpen]);

  const activeId = filtered[safeIndex]?.id;
  useEffect(() => {
    if (!listOpen || !activeId) return;
    document.getElementById(`${listId}-${activeId}`)?.scrollIntoView({ block: "nearest" });
  }, [activeId, listId, listOpen]);

  useEffect(() => {
    if (active) {
      seenOpen.current = true;
      const id = window.setTimeout(() => {
        (people.length > 0 ? searchRef : nameRef).current?.focus();
      }, 40);
      return () => window.clearTimeout(id);
    }
    if (!seenOpen.current) return;
    seenOpen.current = false;
    setPicked(null);
    setName("");
    setEmail("");
    setPhone("");
    setQuery("");
    setListOpen(people.length > 0);
    setActiveIndex(0);
  }, [active, people.length]);

  function applyPick(person: PickablePerson) {
    setPicked(person);
    setName(person.name);
    setEmail(person.email ?? "");
    setPhone(person.phone10 ? formatPhone(person.phone10) : "");
    setQuery("");
    setListOpen(false);
  }

  function clearPick() {
    setPicked(null);
    setName("");
    setEmail("");
    setPhone("");
    setQuery("");
    setListOpen(people.length > 0);
    setActiveIndex(0);
    window.setTimeout(() => searchRef.current?.focus(), 0);
  }

  function onSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!listOpen) {
        setListOpen(true);
        setActiveIndex(0);
        return;
      }
      setActiveIndex((index) => Math.min(index + 1, Math.max(filtered.length - 1, 0)));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setListOpen(true);
      setActiveIndex((index) => Math.max(index - 1, 0));
      return;
    }
    if (event.key === "Enter" && listOpen && filtered[safeIndex]) {
      event.preventDefault();
      applyPick(filtered[safeIndex]);
      return;
    }
    if (event.key === "Escape") setListOpen(false);
  }

  return (
    <>
      {people.length > 0 ? (
        <div ref={rootRef} className="flex flex-col gap-2">
          <Label htmlFor={searchId}>Alguien que ya conoces</Label>
          {picked ? (
            <div className="flex items-center gap-2 rounded-xl border bg-background px-2 py-1.5">
              <Avatar name={picked.name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{picked.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{contactLine(picked)}</span>
              </span>
              <button
                type="button"
                className="h-11 shrink-0 px-2 text-sm font-semibold text-primary"
                onClick={clearPick}
              >
                Cambiar
              </button>
            </div>
          ) : (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input
                  ref={searchRef}
                  id={searchId}
                  role="combobox"
                  aria-expanded={listOpen}
                  aria-controls={listId}
                  aria-autocomplete="list"
                  aria-activedescendant={listOpen && filtered[safeIndex] ? `${listId}-${filtered[safeIndex].id}` : undefined}
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="Busca por nombre o celular"
                  className="h-11 pl-9"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setActiveIndex(0);
                    setListOpen(true);
                  }}
                  onFocus={() => setListOpen(true)}
                  onKeyDown={onSearchKeyDown}
                />
              </div>
              {listOpen ? (
                <ul
                  id={listId}
                  role="listbox"
                  aria-label="Personas que ya conoces"
                  className="max-h-56 overflow-y-auto overscroll-contain rounded-xl border bg-popover p-1 shadow-md"
                >
                  {filtered.length === 0 ? (
                    <li className="px-3 py-3 text-sm text-muted-foreground">Nadie coincide. Escríbela abajo.</li>
                  ) : (
                    filtered.map((person, index) => {
                      const selected = index === safeIndex;
                      return (
                        <li key={person.id}>
                          <button
                            type="button"
                            role="option"
                            id={`${listId}-${person.id}`}
                            aria-selected={selected}
                            tabIndex={-1}
                            className={cn(
                              "flex min-h-11 w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left",
                              selected && "bg-muted",
                            )}
                            onMouseEnter={() => setActiveIndex(index)}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => applyPick(person)}
                          >
                            <Avatar name={person.name} />
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-medium">{person.name}</span>
                              <span className="block truncate text-xs text-muted-foreground">{contactLine(person)}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })
                  )}
                </ul>
              ) : null}
            </>
          )}
        </div>
      ) : null}
      {people.length > 0 && !picked ? <p className="text-sm text-muted-foreground">O escribe a alguien nuevo.</p> : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor={fieldId(idPrefix, "name")}>Nombre</Label>
        <Input
          ref={nameRef}
          id={fieldId(idPrefix, "name")}
          name="name"
          required
          autoComplete="name"
          readOnly={locked}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="h-11 read-only:bg-muted/60"
        />
        {picked ? <input type="hidden" name="personId" value={picked.id} /> : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={fieldId(idPrefix, "email")}>Correo</Label>
          <Input
            id={fieldId(idPrefix, "email")}
            name="email"
            type="email"
            autoComplete="email"
            readOnly={locked}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-11 read-only:bg-muted/60"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={fieldId(idPrefix, "phone")}>Celular</Label>
          <Input
            id={fieldId(idPrefix, "phone")}
            name="phone"
            inputMode="tel"
            autoComplete="tel"
            readOnly={locked}
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            className="h-11 read-only:bg-muted/60"
          />
        </div>
      </div>
    </>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-semibold text-primary" aria-hidden>
      {initials(name)}
    </span>
  );
}

function fieldId(prefix: string, name: string) {
  return `${prefix}-${name}`;
}
