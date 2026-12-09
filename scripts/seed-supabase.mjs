/**
 * Creates the demo users in Supabase Auth and a profile + person row for each.
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
 * Users are created already confirmed, so Confirm email can stay off or on.
 * Groups are not copied: the Oaxaca story lives in mock mode. On Supabase, create them in the app.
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
  {
    id: "11111111-1111-4111-8111-111111111111",
    personId: "44444444-4444-4444-8444-444444444441",
    name: "Vale Mendoza",
    email: "vale@caele.app",
    phone10: "5500000001",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    personId: "44444444-4444-4444-8444-444444444442",
    name: "Ana Ruiz",
    email: "ana@caele.app",
    phone10: "5500000002",
    clabe: true,
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    personId: "44444444-4444-4444-8444-444444444443",
    name: "Luis Ortega",
    email: "luis@caele.app",
    phone10: "5500000003",
  },
];

for (const person of people) {
  const { error } = await supabase.auth.admin.createUser({
    id: person.id,
    email: person.email,
    password,
    email_confirm: true,
  });
  if (error && !error.message.toLowerCase().includes("already")) {
    console.error(person.name, error.message);
    process.exit(1);
  }
  const { error: profileError } = await supabase.from("profiles").upsert({
    id: person.id,
    email: person.email,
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
  const { error: personError } = await supabase.from("people").upsert({
    id: person.personId,
    profile_id: person.id,
    display_name: person.name,
    email: person.email,
    phone10: person.phone10,
  });
  if (personError) {
    console.error(personError.message);
    process.exit(1);
  }
  console.log("listo", person.name, person.email);
}

console.log("Usuarios listos. La contraseña de demo es", password);
console.log("Los grupos de la historia (Oaxaca, Depa) están en DATA_MODE=mock. En Supabase créalos desde la app.");
