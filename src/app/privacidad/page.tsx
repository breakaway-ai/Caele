import Link from "next/link";

export default function PrivacidadPage() {
  return (
    <main id="contenido" className="mx-auto max-w-2xl px-5 py-12">
      <Link href="/" className="text-sm text-muted-foreground">
        ← Cáele
      </Link>
      <h1 className="display mt-4 text-4xl">Privacidad</h1>
      <div className="mt-6 flex flex-col gap-4 text-sm leading-relaxed text-muted-foreground">
        <p>
          Cáele guarda tu nombre, correo, celular de 10 dígitos y los gastos de tus grupos para calcular saldos. La contraseña la maneja Supabase Auth. En el modo local de prueba vive cifrada en un archivo que no se sube a git.
        </p>
        <p>
          La CLABE completa se envía a pey, el banco que procesa el cobro CoDi, y no se guarda en Cáele: solo los últimos 4 dígitos, el nombre del titular y el identificador de la cuenta. Cuando esa cuenta ya está activa, el cobro deposita ahí. Mientras Banxico la valida, el cobro llega a la cuenta de respaldo de Cáele.
        </p>
        <p>
          Una foto de ticket se usa para proponer el monto y se guarda para el grupo. Si hay una llave de AI Gateway, la imagen se manda a ese servicio para leerla.
        </p>
        <p>El aviso de pago llega firmado desde tu banco. No hay bot de WhatsApp ni se comparten datos con Meta.</p>
      </div>
    </main>
  );
}
