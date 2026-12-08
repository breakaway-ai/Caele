/**
 * Creates the demo users in Supabase Auth and copies the mock seed into Postgres.
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment.
 * Turn off "Confirm email" is not required: users are created already confirmed.
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const password = "caele-demo";
const people = [
  { id: "11111111-1111-4111-8111-111111111111", name: "Vale Mendoza", phone10: "5500000001" },
  { id: "22222222-2222-4222-8222-222222222222", name: "Ana Ruiz", phone10: "5500000002", clabe: true },
  { id: "33333333-3333-4333-8333-333333333333", name: "Luis Ortega", phone10: "5500000003" },
];

for (const person of people) {
  const { error } = await supabase.auth.admin.createUser({
    id: person.id,
    email: `${person.phone10}@users.caele.app`,
    password,
    email_confirm: true,
  });
  if (error && !error.message.toLowerCase().includes("already")) {
    console.error(person.name, error.message);
    process.exit(1);
  }
  const { error: profileError } = await supabase.from("profiles").upsert({
    id: person.id,
    display_name: person.name,
    phone10: person.phone10,
    codi_status: person.clabe ? "active" : "none",
    pey_bank_account_id: person.clabe ? "mock_ba_ana" : null,
    clabe_last4: person.clabe ? "5713" : null,
    account_holder_name: person.clabe ? person.name : null,
  });
  if (profileError) {
    console.error(profileError.message);
    process.exit(1);
  }
  console.log("listo", person.name);
}

console.log("Usuarios listos. La contraseña de demo es", password);
console.log("Los grupos y gastos de la demo viven en el modo mock. En Supabase créalos desde la app.");
