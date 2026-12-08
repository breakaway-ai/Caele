import Link from "next/link";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-lg px-4 pb-16">
      <header className="flex items-center justify-between py-5">
        <p className="display text-3xl text-noche">Cáele</p>
        <Link className="btn btn-ghost" href="/entrar">
          Entrar
        </Link>
      </header>

      <p className="badge bg-noche text-limon">Hackatón México 2026</p>
      <h1 className="display mt-4 text-5xl text-noche">
        Cuentas claras, <span className="text-bugambilia">amistades largas.</span>
      </h1>
      <p className="mt-4 text-lg text-tinta-suave">
        El Splitwise con acento mexicano: apuntas el gasto, el grupo aprueba saldar, y cada quien paga con CoDi sin perseguir a nadie por el chat.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link className="btn btn-primary" href="/entrar">
          Cáele, entro
        </Link>
        <a className="btn btn-ghost" href="#como">
          Cómo se cobra
        </a>
      </div>

      <article className="cuenta mt-8" aria-label="Ejemplo de una cuenta">
        <div className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-extrabold tracking-widest text-tinta-suave uppercase">Viaje a Oaxaca</p>
              <h2 className="display mt-1 text-3xl">La cuenta</h2>
            </div>
            <span className="stamp">Cáele</span>
          </div>
          <ul className="mt-4 grid gap-2 text-sm">
            <li className="flex justify-between border-b border-dashed border-linea pb-2">
              <span>Vale → Ana</span>
              <span className="font-extrabold">$808.00</span>
            </li>
            <li className="flex justify-between border-b border-dashed border-linea pb-2">
              <span>Sofi → Ana</span>
              <span className="font-extrabold">$276.00</span>
            </li>
            <li className="flex justify-between">
              <span>Luis → Ana</span>
              <span className="font-extrabold">$258.00</span>
            </li>
          </ul>
          <p className="mt-4 text-sm text-tinta-suave">Tres transferencias, no doce. El dinero cae en la CLABE de Ana.</p>
        </div>
      </article>

      <section id="como" className="mt-10 grid gap-3">
        <h2 className="display text-3xl">Tres pasos y a la paz</h2>
        {[
          ["1", "Apunten", "En la app o por WhatsApp: “pagué 450 de tacos entre Ana, Luis y yo”. El bot confirma antes de guardar. Una foto del ticket también sirve."],
          ["2", "Aprueben", "Alguien propone la resolución. Cada quien dice que sí en la app o contesta “apruebo” en WhatsApp. Quien no tiene cuenta también puede."],
          ["3", "Paguen con CoDi", "pey manda el cobro al celular del que debe, directo a la CLABE de quien recibe. El webhook marca pagado y le avisa al otro."],
        ].map(([n, title, copy]) => (
          <article key={n} className="card p-4">
            <p className="figure text-bugambilia text-2xl">{n}</p>
            <h3 className="mt-1 text-lg font-extrabold">{title}</h3>
            <p className="mt-1 text-sm text-tinta-suave">{copy}</p>
          </article>
        ))}
      </section>

      <section className="mt-8 card p-4">
        <h2 className="text-lg font-extrabold">El dinero no se queda en Cáele</h2>
        <p className="mt-2 text-sm text-tinta-suave">
          Cada cobro CoDi lleva el <span className="font-bold text-tinta">bankAccountId</span> de quien debe recibir. pey lo deposita en esa CLABE. Si todavía no está activa con Banxico, el cobro no sale: no usamos la cuenta de la plataforma como cajón.
        </p>
      </section>

      <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 text-sm text-tinta-suave">
        <p>pey · AI Builders México · SpaceXAI</p>
        <Link className="font-bold text-tinta" href="/privacidad">
          Privacidad
        </Link>
      </footer>
    </div>
  );
}
