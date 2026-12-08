import { requireProfile } from "@/lib/auth/current";
import { whatsAppMode } from "@/lib/env";
import { formatPhone } from "@/lib/domain/phone";
import { db } from "@/lib/service/common";
import { chatAction } from "@/server/actions";
import { Submit } from "@/components/submit";

export default async function ChatPage({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  const profile = await requireProfile();
  const params = await searchParams;
  const groups = await db().groupsForProfile(profile.id);
  const people = new Map<string, string>();
  people.set(profile.phone10, `${profile.displayName} (tú)`);
  for (const group of groups) {
    for (const member of await db().members(group.id)) {
      if (!people.has(member.phone10)) people.set(member.phone10, member.displayName);
    }
  }
  const phone = params.as && people.has(params.as) ? params.as : profile.phone10;
  const messages = await db().messages(phone, 40);
  const mock = whatsAppMode() === "mock";

  return (
    <div className="grid gap-3">
      <div>
        <h1 className="display text-4xl">WhatsApp</h1>
        <p className="text-sm text-tinta-suave">
          {mock
            ? "Simulador. En producción estos mensajes salen por la Cloud API de Meta."
            : "El bot ya está conectado a Meta. Esto es la copia de la conversación."}
        </p>
      </div>

      {mock && people.size > 1 ? (
        <form className="flex items-end gap-2" action="/app/chat" method="get">
          <label className="label grow">
            Hablar como
            <select key={phone} className="field" name="as" defaultValue={phone}>
              {[...people.entries()].map(([value, label]) => (
                <option key={value} value={value}>
                  {label} · {formatPhone(value)}
                </option>
              ))}
            </select>
          </label>
          <button className="btn btn-ghost">Ver</button>
        </form>
      ) : null}

      <ol className="grid gap-2" aria-live="polite">
        {messages.length === 0 ? <li className="text-sm text-tinta-suave">Todavía no hay mensajes. Prueba: ¿cuánto debo?</li> : null}
        {messages.map((message) => (
          <li
            key={message.id}
            className={
              message.direction === "out"
                ? "justify-self-start max-w-[90%] rounded-2xl rounded-bl-sm bg-white px-3 py-2 text-sm"
                : "justify-self-end max-w-[90%] rounded-2xl rounded-br-sm bg-noche px-3 py-2 text-sm text-papel"
            }
          >
            <span className="whitespace-pre-wrap">{message.body}</span>
          </li>
        ))}
      </ol>

      <form action={chatAction} className="grid gap-2">
        <input type="hidden" name="phone10" value={phone} />
        <label className="sr-only" htmlFor="texto">
          Mensaje
        </label>
        <input id="texto" className="field" name="text" placeholder="pagué 450 de tacos entre Ana y yo" />
        <Submit className="btn btn-primary">Enviar</Submit>
      </form>
      <div className="flex flex-wrap gap-2">
        <form action={chatAction}>
          <input type="hidden" name="phone10" value={phone} />
          <input type="hidden" name="text" value="¿cuánto debo?" />
          <Submit className="btn btn-ghost">¿Cuánto debo?</Submit>
        </form>
        <form action={chatAction}>
          <input type="hidden" name="phone10" value={phone} />
          <input type="hidden" name="ticket" value="1" />
          <Submit className="btn btn-limon">Ticket de ejemplo</Submit>
        </form>
      </div>
    </div>
  );
}
