import Link from "next/link";

export default function PrivacidadPage() {
  return (
    <main id="contenido" className="mx-auto max-w-2xl px-5 py-12">
      <Link href="/" className="text-sm text-muted-foreground">
        ← Cáele
      </Link>
      <h1 className="display mt-4 text-4xl">Aviso de privacidad</h1>
      <div className="mt-6 flex flex-col gap-4 text-sm leading-relaxed text-muted-foreground">
        <p>
          El responsable de tus datos es Breakaway (Brk Ai, S.A. de C.V.). Para ejercer tus derechos o hacer una pregunta, el contacto está en breakaway.work.
        </p>
        <p>
          Cáele trata tu nombre, correo, celular de 10 dígitos, los gastos y pagos de tus grupos, y la foto de un ticket si la subes. De tu CLABE solo guardamos los últimos 4 dígitos, el nombre del titular y el identificador que nos da pey. La CLABE completa se envía a pey para registrarla y no se queda en Cáele. La contraseña la maneja Supabase Auth.
        </p>
        <p>
          Usamos esos datos para armar los saldos del grupo, avisarte un cobro CoDi y mostrar quién pagó qué. El cobro solo sale cuando la CLABE de quien recibe ya está activa, y el dinero entra a esa cuenta.
        </p>
        <p>
          Quienes tratan datos por nosotros: Supabase guarda la base y la sesión, Vercel aloja la aplicación, y pey es el proveedor de pagos CoDi (no es el banco). Si hay una llave de AI Gateway, la foto del ticket se manda a ese servicio para leer el monto.
        </p>
        <p>
          Puedes pedir acceso, rectificación, cancelación u oposición (derechos ARCO) escribiendo a Breakaway desde breakaway.work. Dinos qué dato y qué quieres que hagamos con él.
        </p>
      </div>
    </main>
  );
}
