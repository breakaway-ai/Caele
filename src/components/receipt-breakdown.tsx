import { formatMXN } from "@/lib/domain/money";
import type { StoredReceipt } from "@/lib/data/types";

export function ReceiptBreakdown({
  receipt,
  people,
  imageHref,
  showHeading = true,
}: {
  receipt: StoredReceipt;
  people: { id: string; name: string }[];
  imageHref: string | null;
  showHeading?: boolean;
}) {
  const nameOf = (id: string) => people.find((person) => person.id === id)?.name ?? "Alguien";
  return (
    <section className="flex flex-col gap-3 rounded-3xl border bg-card p-4">
      <div>
        {showHeading ? <h2 className="font-semibold">{receipt.header.merchant ?? "Ticket"}</h2> : null}
        <p className="text-sm text-muted-foreground">
          {receipt.header.taxCents > 0 ? `IVA desglosado: se suma ${formatMXN(receipt.header.taxCents)}` : "IVA incluido en los precios"}
          {" · "}
          {receipt.header.tipCents > 0 ? `propina ${formatMXN(receipt.header.tipCents)}` : "sin propina"}
          {receipt.header.extraCents > 0 ? ` · otros ${formatMXN(receipt.header.extraCents)}` : ""}
          {receipt.header.discountCents ? ` · descuento ${formatMXN(receipt.header.discountCents)}` : ""}
          {" · "}
          {receipt.header.adjustmentMode === "even" ? "propina en partes iguales" : "propina según lo pedido"}
        </p>
      </div>
      {imageHref ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageHref} alt={`Foto del ticket de ${receipt.header.merchant ?? "este gasto"}`} className="max-h-80 w-full rounded-2xl object-contain bg-white" />
      ) : null}
      <ul className="flex flex-col gap-2">
        {receipt.items.map((item) => {
          const who = receipt.assignments.filter((row) => row.itemId === item.id);
          return (
            <li key={item.id} className="flex items-start justify-between gap-3 text-sm">
              <span>
                <span className="font-medium">
                  {item.quantity > 1 ? `${item.quantity} × ` : ""}
                  {item.name}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {who.length === 0
                    ? "Sin asignar"
                    : who
                        .map((row) => (row.units ? `${nameOf(row.personId)} (${row.units})` : nameOf(row.personId).split(" ")[0]))
                        .join(", ")}
                </span>
              </span>
              <span className="tabular-nums">{formatMXN(item.lineCents)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
