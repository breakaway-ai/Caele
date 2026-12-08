import Link from "next/link";

export default function PrivacidadPage() {
  return (
    <div className="mx-auto grid max-w-lg gap-4 px-4 py-8">
      <Link href="/" className="text-sm font-bold">
        ← Cáele
      </Link>
      <h1 className="display text-4xl">Privacidad</h1>
      <p>
        Cáele guarda tu nombre, tu celular mexicano y los gastos de los grupos donde estás, para calcular saldos y mandarte avisos por WhatsApp.
      </p>
      <p>
        La CLABE se envía a pey para darla de alta en CoDi. En nuestra base solo quedan los últimos cuatro dígitos y el identificador que pey devuelve. No vendemos datos. Es un proyecto del Hackatón México 2026.
      </p>
    </div>
  );
}
