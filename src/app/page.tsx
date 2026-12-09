import Link from "next/link";
import { ArrowRight, Banknote, QrCode, ShieldCheck, Smartphone, Users } from "lucide-react";
import { Emoji3D } from "@/components/emoji-3d";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

const steps = [
  {
    n: "01",
    title: "Apunten el gasto",
    body: "Quién pagó, cuánto, entre quiénes. Igual, montos, porcentajes o partes. Una foto del ticket puede llenar el formulario.",
  },
  {
    n: "02",
    title: "Vean quién le debe a quién",
    body: "Por grupo, por amigo y en total. Si quieren menos transferencias, simplifiquen las deudas del grupo.",
  },
  {
    n: "03",
    title: "Salden con CoDi",
    body: "Quien debe toca Pagar con CoDi. Le llega el cobro a su app de banco y, si no, el QR. El dinero cae en la CLABE de su amigo.",
  },
];

const reasons = [
  { icon: Banknote, title: "Sin comisión", body: "CoDi es el cobro digital de Banxico. De banco a banco, sin que una app se quede un porcentaje." },
  { icon: Smartphone, title: "En segundos", body: "La notificación abre el pago en la app del banco. El QR está ahí por si el push no llega." },
  { icon: ShieldCheck, title: "Cáele no guarda el dinero", body: "Cada persona registra su CLABE. Cada cobro lleva esa cuenta. Nosotros no somos una alcancía." },
  { icon: Users, title: "También en efectivo", body: "Si ya se pagaron por fuera, se registra y los saldos se mueven. Igual que apuntarlo en la libreta." },
];

const faqs = [
  {
    q: "¿Qué significa Cáele?",
    a: "Es la forma mexicana de decir «ánimo, pon tu parte». La app es ese empujón: la cuenta ya está clara y saldarla toma un toque.",
  },
  {
    q: "¿El dinero pasa por Cáele?",
    a: "No. Registras tu CLABE, pey la da de alta y cada cobro se deposita ahí. Si tu cuenta aún no está activa, el cobro no sale.",
  },
  {
    q: "¿Cuánto tarda en activarse la CLABE?",
    a: "Banxico puede tardar hasta 5 días hábiles. En la cuenta ves si está pendiente, activa o con error. Mientras tanto puedes apuntar gastos y registrar pagos en efectivo.",
  },
  {
    q: "¿Y si alguien no tiene cuenta en Cáele?",
    a: "Lo agregas con nombre y correo o celular. Le compartes el enlace del grupo y, cuando se registra, reclama su lugar y ve lo que le toca.",
  },
  {
    q: "¿Puedo pagar solo una parte?",
    a: "Sí. Al saldar eliges el monto, hasta el total de esa deuda. El resto se queda visible.",
  },
];

export default function HomePage() {
  return (
    <div className="mesh page-enter min-h-dvh">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Cáele
        </Link>
        <nav className="flex items-center gap-2" aria-label="Sitio">
          <ThemeToggle />
          <Button variant="ghost" render={<Link href="/entrar" />}>
            Entrar
          </Button>
          <Button className="h-11" render={<Link href="/registro" />}>
            Crear cuenta
          </Button>
        </nav>
      </header>

      <main id="contenido">
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-8 pb-20 lg:grid-cols-[1.05fr_0.95fr] lg:pt-16">
          <div>
            <p className="mb-4 inline-flex rounded-full border bg-card px-3 py-1 text-sm font-medium text-primary">
              Gastos compartidos · se saldan con CoDi
            </p>
            <h1 className="display text-5xl text-foreground sm:text-6xl lg:text-7xl">
              Cuentas claras, amistades largas.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              Cáele es partir la cuenta con tus amigos y cobrar tu parte sin perseguir transferencias. El saldo se ve aquí. El dinero va de su banco al tuyo.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button className="h-11 px-5" render={<Link href="/registro" />}>
                Empieza gratis <ArrowRight />
              </Button>
              <Button variant="outline" className="h-11" render={<Link href="#como" />}>
                Cómo funciona
              </Button>
            </div>
            <div className="mt-8 flex items-end gap-2" aria-hidden>
              <Emoji3D name="money-bag" size={112} priority />
              <Emoji3D name="coin" size={68} delay="0.4s" className="mb-1" priority />
              <Emoji3D name="handshake" size={92} delay="0.8s" className="mb-1" priority />
            </div>
          </div>
          <Preview />
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-20" id="significa">
          <div className="rounded-3xl border bg-card px-6 py-10 sm:px-10">
            <p className="text-sm font-medium tracking-wide text-primary uppercase">La palabra</p>
            <h2 className="display mt-3 text-4xl sm:text-5xl">Cáele es «ánimo, pon tu parte».</h2>
            <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
              En México se lo dices a alguien para que se sume: al viaje, a la cena, a la renta. La app hace esa parte concreta. Nadie tiene que pedir la CLABE en el chat ni revisar si ya cayó.
            </p>
          </div>
        </section>

        <section id="como" className="mx-auto max-w-6xl px-5 pb-20">
          <h2 className="display text-4xl sm:text-5xl">Tres pasos y quedan a mano.</h2>
          <ol className="stagger mt-8 grid gap-4 md:grid-cols-3">
            {steps.map((step) => (
              <li key={step.n} className="lift rounded-3xl border bg-card p-6">
                <p className="text-sm font-medium text-primary">{step.n}</p>
                <h3 className="mt-3 text-xl font-semibold">{step.title}</h3>
                <p className="mt-2 text-muted-foreground">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="codi" className="mx-auto max-w-6xl px-5 pb-20">
          <h2 className="display text-4xl sm:text-5xl">Por qué CoDi</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            El saldo sin un pago es solo una lista. CoDi cierra la cuenta en la app del banco, al momento, directo a quien debe recibir.
          </p>
          <ul className="stagger mt-8 grid gap-4 sm:grid-cols-2">
            {reasons.map((item) => (
              <li key={item.title} className="flex gap-4 rounded-3xl border bg-card p-5">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                  <item.icon className="size-5" />
                </span>
                <span>
                  <h3 className="font-semibold">{item.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{item.body}</p>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section id="faq" className="mx-auto max-w-3xl px-5 pb-20">
          <h2 className="display text-4xl">Preguntas</h2>
          <div className="mt-6 divide-y rounded-3xl border bg-card px-5">
            {faqs.map((item) => (
              <details key={item.q} className="group py-4">
                <summary className="cursor-pointer list-none font-medium [&::-webkit-details-marker]:hidden">
                  {item.q}
                </summary>
                <p className="pt-2 text-sm text-muted-foreground">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-20">
          <div className="rounded-3xl bg-primary px-6 py-12 text-primary-foreground sm:px-12">
            <h2 className="display text-4xl sm:text-5xl">La próxima cuenta, cáele.</h2>
            <p className="mt-3 max-w-xl text-primary-foreground/80">
              Crea el grupo, invita con un enlace y salden cuando quieran. En la demo, el cobro se simula con un centavo.
            </p>
            <Button className="mt-6 h-11 bg-background text-foreground hover:bg-background/90" render={<Link href="/registro" />}>
              Crear cuenta <ArrowRight />
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-muted-foreground">
          <p>Cáele · Hackatón México 2026</p>
          <Link href="/privacidad" className="underline-offset-4 hover:underline">
            Privacidad
          </Link>
        </div>
      </footer>
    </div>
  );
}

function Preview() {
  return (
    <div className="lift rounded-[1.75rem] border bg-card p-4 shadow-xl shadow-primary/10" aria-hidden>
      <div className="flex items-center justify-between px-2 py-1">
        <p className="text-sm font-medium">Viaje a Oaxaca</p>
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">CoDi</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-muted p-4">
          <p className="text-xs text-muted-foreground">Te deben</p>
          <p className="mt-1 text-2xl font-semibold text-primary">$4,374.75</p>
        </div>
        <div className="rounded-2xl bg-muted p-4">
          <p className="text-xs text-muted-foreground">Debes</p>
          <p className="mt-1 text-2xl font-semibold text-owe">$808.00</p>
        </div>
      </div>
      <ul className="mt-3 flex flex-col gap-2">
        {[
          ["Vale", "Ana", "$808.00"],
          ["Luis", "Ana", "$258.00"],
          ["Sofi", "Ana", "$276.00"],
        ].map(([from, to, amount]) => (
          <li key={from} className="flex items-center justify-between rounded-2xl border px-3 py-3 text-sm">
            <span>
              <span className="font-medium">{from}</span>
              <span className="text-muted-foreground"> le debe a </span>
              <span className="font-medium">{to}</span>
            </span>
            <span className="font-semibold tabular-nums">{amount}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center justify-between rounded-2xl bg-primary px-4 py-3 text-primary-foreground">
        <span className="flex items-center gap-2 text-sm font-medium">
          <QrCode className="size-4" /> Pagar con CoDi
        </span>
        <span className="text-sm tabular-nums">$808.00</span>
      </div>
    </div>
  );
}
