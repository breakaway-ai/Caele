import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="contenido" className="mesh mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5">
      <p className="text-sm font-medium text-primary">404</p>
      <h1 className="display mt-2 text-4xl">No está por aquí</h1>
      <p className="mt-2 text-muted-foreground">Esa página no existe o el enlace ya no sirve.</p>
      <Button className="mt-6 h-11 w-fit" render={<Link href="/" />}>
        Ir al inicio
      </Button>
    </main>
  );
}
