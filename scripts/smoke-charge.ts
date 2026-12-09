/**
 * Real 1 centavo CoDi charge, to check the pey key and that a phone receives the push.
 *
 *   npx tsx --env-file=.env.local scripts/smoke-charge.ts 5512345678
 */
import { createPush, getTransaction, PeyError } from "../src/lib/pey/client";
import { buildConcept, buildNumRef } from "../src/lib/domain/concept";

async function main() {
  const phone10 = process.argv[2];
  if (!phone10 || !/^\d{10}$/.test(phone10)) {
    console.error("Uso: smoke-charge.ts <teléfono de 10 dígitos>");
    process.exit(1);
  }
  const { transactionId, codiId } = await createPush({
    amountCents: 1,
    phone10,
    concept: buildConcept("Prueba", true),
    numRef: buildNumRef(),
    metadata: { source: "smoke-charge" },
  });
  console.log(`Cobro enviado. transactionId=${transactionId} codiId=${codiId}`);
  const tx = await getTransaction(transactionId);
  console.log(`Estado actual: ${tx.status} por ${tx.amountCents} centavos`);
}

main().catch((error) => {
  if (error instanceof PeyError) console.error(`pey rechazó el cobro (${error.status} ${error.type}): ${error.message}`);
  else console.error(error);
  process.exit(1);
});
