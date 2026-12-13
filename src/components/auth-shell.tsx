import { Wordmark } from "@/components/brand-mark";
import { Emoji3D, type EmojiName } from "@/components/emoji-3d";
import { ThemeToggle } from "@/components/theme-toggle";

const moments: { emoji: EmojiName; label: string }[] = [
  { emoji: "taco", label: "La cena" },
  { emoji: "house", label: "La renta" },
  { emoji: "airplane", label: "El viaje" },
];

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh bg-papel text-tinta dark:bg-[#0c1917] dark:text-papel">
      <div className="absolute top-4 right-4 z-20 sm:top-5 sm:right-6">
        <ThemeToggle />
      </div>
      <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col md:grid md:grid-cols-[minmax(17rem,0.92fr)_minmax(20rem,1fr)] md:items-center md:gap-6 md:px-4 md:py-8 lg:gap-12 lg:px-8">
        <aside aria-label="Cáele" className="hidden rounded-[2rem] bg-esmeralda p-8 text-crema md:block lg:p-12">
          <div className="flex items-start justify-between gap-3">
            <Wordmark size="lg" className="text-crema" />
            <Emoji3D name="coin" size={72} delay="0.3s" priority className="shrink-0" />
          </div>
          <div className="mt-8 lg:mt-12">
            <p className="max-w-xs text-sm font-semibold text-balance text-mango-paint">Gastos compartidos · se saldan con CoDi</p>
            <p className="display mt-4 text-5xl lg:text-6xl xl:text-7xl">
              Pon tu parte.
              <span className="mt-1 block text-mango-paint">Cobra la tuya.</span>
            </p>
            <p className="mt-4 max-w-sm text-base text-crema/85 lg:text-lg">
              La cena, la renta o el viaje. Cada quien ve su parte y el cobro sale del banco.
            </p>
          </div>
          <ul className="mt-8 grid grid-cols-3 gap-2 lg:mt-10 lg:gap-3">
            {moments.map((moment) => (
              <li key={moment.label} className="rounded-2xl bg-crema/15 px-2 py-3 lg:px-3 lg:py-4">
                <Emoji3D name={moment.emoji} size={48} float={false} />
                <p className="mt-2 text-sm font-semibold">{moment.label}</p>
              </li>
            ))}
          </ul>
        </aside>

        <div className="flex min-h-dvh flex-col md:min-h-0">
          <header className="px-5 pt-5 pr-16 sm:px-8 md:hidden">
            <Wordmark />
          </header>
          <main id="contenido" className="page-enter flex flex-1 flex-col px-5 py-8 sm:px-8 md:px-2 md:py-4">
            <div className="mx-auto my-auto w-full max-w-md">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
