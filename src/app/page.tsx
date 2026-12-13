import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Wordmark } from "@/components/brand-mark";
import { Emoji3D, type EmojiName } from "@/components/emoji-3d";
import { LandingPhone } from "@/components/landing-phone";
import { MotionReady } from "@/components/motion-ready";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

const steps: { n: string; title: string; body: string; emoji: EmojiName; className: string }[] = [
  {
    n: "01",
    title: "Crea un grupo",
    body: "Roomies, el viaje o la cena. Invitas con un enlace y cada quien entra cuando pueda.",
    emoji: "house",
    className: "bg-esmeralda text-crema",
  },
  {
    n: "02",
    title: "Agrega gastos o escanea el ticket",
    body: "El monto a mano, o la foto: platillo por platillo, con quien se lo comió.",
    emoji: "receipt",
    className: "bg-mango-paint text-tinta",
  },
  {
    n: "03",
    title: "Salda con CoDi",
    body: "Un toque y el cobro llega a la app del banco. El dinero cae en la CLABE de tu amigo.",
    emoji: "phone",
    className: "bg-coral text-crema",
  },
];

const cases: { title: string; body: string; emoji: EmojiName; className: string }[] = [
  {
    title: "Roomies",
    body: "La renta, el súper y el gas. El mes cierra sin la hoja de cálculo.",
    emoji: "house",
    className: "bg-esmeralda text-crema",
  },
  {
    title: "Viajes",
    body: "Oaxaca, la gasolina, el hostal. Cada quien ve su parte antes de volver.",
    emoji: "airplane",
    className: "bg-mango-paint text-tinta",
  },
  {
    title: "La peda del viernes",
    body: "Los tacos y las chelas. Quien pagó cobra sin perseguir el chat.",
    emoji: "taco",
    className: "bg-coral text-crema",
  },
  {
    title: "La tanda",
    body: "La ronda queda apuntada. Cuando toca, CoDi hace el resto.",
    emoji: "handshake",
    className: "bg-tinta text-crema",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-dvh bg-papel text-tinta dark:bg-[#0c1917] dark:text-papel">
      <MotionReady />
      <header className="sticky top-0 z-30 border-b border-tinta/10 bg-papel/85 backdrop-blur-md dark:border-white/10 dark:bg-[#0c1917]/85">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Wordmark size="md" className="min-w-0" />
          <nav className="flex items-center gap-1 sm:gap-2" aria-label="Sitio">
            <ThemeToggle />
            <Button variant="ghost" className="px-2 sm:px-3" render={<Link href="/entrar" />}>
              Entrar
            </Button>
            <Button className="h-10 px-3 sm:h-11 sm:px-4" render={<Link href="/registro" />}>
              <span className="sm:hidden">Empezar</span>
              <span className="hidden sm:inline">Crear cuenta</span>
            </Button>
          </nav>
        </div>
      </header>

      <main id="contenido">
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-8 pb-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-6 lg:pt-16 lg:pb-24">
          <div>
            <p className="inline-flex rounded-full bg-esmeralda/10 px-3 py-1 text-sm font-semibold text-esmeralda">
              Gastos compartidos · se saldan con CoDi
            </p>
            <h1 className="mt-5 text-[2.7rem] leading-[0.92] font-semibold tracking-[-0.045em] text-balance sm:text-7xl lg:text-8xl">
              Pon tu parte.
              <span className="mt-1 block text-esmeralda">Cobra la tuya.</span>
            </h1>
            <p className="mt-5 max-w-md text-lg text-tinta/75 dark:text-papel/75">
              Cáele parte la cena, la renta o el viaje y cobra con CoDi. Si la CLABE ya está activa, entra a quien cobra. Mientras Banxico la activa, entra a la cuenta de Cáele.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button className="h-12 px-5 text-base" render={<Link href="/registro" />}>
                Empieza gratis <ArrowRight />
              </Button>
              <Button variant="outline" className="h-12 bg-transparent px-5 text-base dark:bg-transparent" render={<Link href="#como" />}>
                Cómo funciona
              </Button>
            </div>
          </div>

          <div className="relative pt-12 lg:pt-8">
            <div className="relative rounded-[2rem] bg-esmeralda px-3 pt-8 pb-6 sm:px-8 sm:pt-10">
              <Emoji3D name="money-bag" size={132} priority className="absolute -top-10 right-1 z-20 sm:-top-12 sm:right-4 sm:size-40" />
              <Emoji3D name="coin" size={84} delay="0.35s" className="absolute -bottom-5 -left-2 z-20 sm:left-1" />
              <div className="relative z-10">
                <LandingPhone />
              </div>
            </div>
          </div>
        </section>

        <section id="como" className="rise-in scroll-mt-24 mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
          <h2 className="max-w-xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl">Tres pasos y quedan a mano.</h2>
          <ol className="mt-8 grid gap-4 lg:grid-cols-3">
            {steps.map((step) => (
              <li key={step.n} className={`relative min-h-80 overflow-hidden rounded-[2rem] p-6 sm:p-7 ${step.className}`}>
                <div className="relative z-10 max-w-[15rem] pb-16">
                  <p className="text-sm font-bold tracking-wide opacity-80">{step.n}</p>
                  <h3 className="mt-6 text-3xl font-semibold tracking-tight text-balance">{step.title}</h3>
                  <p className="mt-3 text-base opacity-90">{step.body}</p>
                </div>
                <Emoji3D name={step.emoji} size={112} float={false} className="absolute -right-2 -bottom-2" />
              </li>
            ))}
          </ol>
        </section>

        <section className="rise-in mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <h2 className="max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl">La cuenta, como se vive.</h2>
          <div className="mt-8 grid gap-4 lg:grid-cols-2">
            <article className="relative min-h-80 overflow-hidden rounded-[2rem] bg-tinta p-7 text-crema sm:p-9 lg:row-span-2">
              <p className="text-sm font-bold tracking-wide text-mango-paint">Ticket partido</p>
              <h3 className="mt-4 max-w-sm text-4xl font-semibold tracking-tight text-balance">Cada platillo con su persona.</h3>
              <p className="mt-4 max-w-sm text-lg text-crema/80">
                La foto propone los renglones. Tú confirmas quién se comió qué, la propina y el IVA. Nada de “lo partimos en cuatro” cuando alguien no pidió chela.
              </p>
              <Emoji3D name="receipt" size={168} className="absolute -right-4 -bottom-6" />
            </article>
            <article className="relative overflow-hidden rounded-[2rem] bg-crema p-7 text-tinta dark:bg-[#16332c] dark:text-crema">
              <Emoji3D name="coin" size={92} float={false} className="absolute -top-2 right-2" />
              <h3 className="max-w-[14rem] text-2xl font-semibold tracking-tight">Saldos en tiempo real</h3>
              <p className="mt-2 max-w-sm text-tinta/75 dark:text-crema/75">
                Lo que te deben y lo que debes, por grupo y por amigo. Se mueve en cuanto alguien apunta un gasto o un pago.
              </p>
            </article>
            <article className="relative overflow-hidden rounded-[2rem] bg-esmeralda p-7 text-crema">
              <h3 className="max-w-sm text-2xl font-semibold tracking-tight">CoDi. Cero comisión. Sin wallet.</h3>
              <p className="mt-2 max-w-sm text-crema/85">
                El cobro sale de la app del banco. Si la CLABE ya está activa, entra a quien cobra. Mientras Banxico la activa, entra a la cuenta de Cáele.
              </p>
            </article>
          </div>
        </section>

        <section className="rise-in bg-mango-paint text-tinta">
          <div className="mx-auto grid max-w-6xl items-end gap-6 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[auto_1fr]">
            <p className="text-7xl leading-none font-semibold tracking-[-0.05em] sm:text-9xl">cáele</p>
            <div className="max-w-xl pb-2">
              <p className="text-sm font-bold tracking-[0.16em] uppercase">Qué significa</p>
              <p className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Ánimo, pon tu parte.</p>
              <p className="mt-3 text-lg">
                Se lo dices al amigo que todavía no transfiere. La app se lo dice con un botón, y el dinero sale de su banco.
              </p>
            </div>
          </div>
        </section>

        <section className="rise-in mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <h2 className="max-w-xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl">Para la cuenta que sí se arma.</h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {cases.map((item) => (
              <li key={item.title} className={`relative min-h-56 overflow-hidden rounded-[2rem] p-7 ${item.className}`}>
                <div className="relative z-10 max-w-[16rem] pb-10">
                  <h3 className="text-3xl font-semibold tracking-tight">{item.title}</h3>
                  <p className="mt-2 text-base opacity-90">{item.body}</p>
                </div>
                <Emoji3D name={item.emoji} size={112} float={false} className="absolute -right-2 -bottom-2" />
              </li>
            ))}
          </ul>
        </section>

        <section className="rise-in px-4 pb-16 sm:px-6 sm:pb-24">
          <div className="mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-esmeralda px-6 py-14 text-crema sm:px-12 sm:py-20">
            <h2 className="max-w-3xl text-5xl font-semibold tracking-[-0.04em] text-balance sm:text-7xl">La próxima cuenta, cáele.</h2>
            <p className="mt-4 max-w-xl text-lg text-crema/85">Crea el grupo, invita con un enlace y salden cuando quieran. En la demo, el cobro de prueba es de un centavo.</p>
            <Button className="mt-8 h-12 bg-mango-paint px-5 text-base text-tinta hover:bg-mango-paint/90" render={<Link href="/registro" />}>
              Crear cuenta <ArrowRight />
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-tinta/10 dark:border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-6">
          <Wordmark size="sm" />
          <p className="text-sm text-tinta/70 dark:text-papel/70">Hackatón México 2026</p>
          <Link href="/privacidad" className="text-sm font-medium underline-offset-4 hover:underline">
            Privacidad
          </Link>
        </div>
      </footer>
    </div>
  );
}
