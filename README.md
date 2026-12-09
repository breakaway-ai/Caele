# Cáele

**Cuentas claras, amistades largas.**

Cáele parte gastos como Splitwise y los salda con CoDi. Alguien apunta lo que pagó, el grupo ve quién le debe a quién, y quien debe paga desde su app de banco. El dinero entra a la CLABE de quien lo recibe. Cáele no lo retiene.

Hecho para el Hackatón México 2026 (pey, AI Builders México y SpaceXAI). Corre en local sin credenciales de Supabase ni de pey.

## Cómo levantarlo

```bash
cp .env.example .env.local
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) y entra como **Vale**, **Ana** o **Luis** (`vale@caele.app`, `ana@caele.app`, `luis@caele.app`). La contraseña es `caele-demo`. Sofi Beltrán no tiene cuenta: está en el viaje a Oaxaca y se puede reclamar si alguien se registra con `sofi@caele.app`.

```bash
npm test
npm run lint
npm run typecheck
```

## Qué hay adentro

- Cuenta con correo y contraseña. El celular de 10 dígitos vive en el perfil porque el push de CoDi lo necesita. En mock, la sesión es una cookie firmada. Con Supabase, la contraseña vive en Auth (desactiva *Confirm email* para entrar al momento).
- Amigos y grupos. Una persona puede estar solo con su nombre y correo o celular. Un enlace `/unirse/…` le deja reclamar ese lugar al registrarse.
- Gastos en centavos: una o varias personas pagan; se parte en partes iguales, montos exactos, porcentajes o partes; se elige quién entra. Hay categoría, fecha, nota y foto de ticket. Con `AI_GATEWAY_API_KEY` la foto propone el monto. Se editan y se borran.
- Saldos por grupo, por amigo y en total: **te deben** y **debes**. Cada grupo tiene el interruptor *Simplificar deudas*.
- Actividad del grupo y de la cuenta.
- Saldar de a dos. Quien debe toca **Pagar con CoDi** (push `POST /codi/pn` y QR `POST /codi/qr`). Quien cobra toca **Cobrar con CoDi** y el push le llega a quien debe. **Registrar pago en efectivo** apunta un pago fuera de CoDi. No hay una ronda en la que todo el grupo apruebe.
- `PEY_MODE=mock` no llama a api.pey.mx. El botón **Simular pago CoDi** firma un webhook Standard Webhooks y pasa por el mismo handler que producción. `DEMO_CHARGE_CENTS=1` cobra un centavo y deja la deuda en pesos reales. El cobro dura 360 segundos, lo más corto que pey acepta.

La semilla trae *Viaje a Oaxaca* (Vale, Ana, Luis y Sofi) y *Depa* (Vale y Ana). Ana ya tiene CLABE activa en mock, así que Vale puede pagarle.

## Arquitectura

Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, shadcn/ui. El cliente de pey sigue el de Pa' llevar: una API key, `bankAccountId` opcional, expiración de 360 s, timeout de 15 s, errores sin la llave ni el teléfono completo, y el QR dibujado en el servidor cuando el PNG de pey no sirve.

```
src/lib/domain     división, deudas, simplificar, CLABE, teléfonos
src/lib/pey        POST /codi/pn, /codi/qr, /bank-account, GET /transaction, webhooks
src/lib/service    cuentas, grupos, gastos, saldos, cobros
src/lib/data       MockRepo (JSON en .data/) o SupabaseRepo
src/app/api/pey    webhook de pey
src/app/api/recibos  lectura de tickets y la foto guardada
src/app/api/dev/pey/confirm   solo si PEY_MODE=mock
```

`DATA_MODE=mock` (el default) persiste en `.data/caele.json`. `DATA_MODE=supabase` usa el service role en el servidor, después de comprobar la sesión. Las políticas RLS dejan leer al miembro del grupo y no abren escritura al navegador: un cliente no puede marcar un pago ni cambiar la CLABE de otro.

La pantalla del cobro se refresca cada 4 segundos. Si hay Supabase, también escucha Realtime en `payments`.

## CoDi y pey: el dinero no se queda en Cáele

Un cobro de pey, si no dices otra cosa, entra a la cuenta CoDi ligada a la API key: la de la plataforma. Cáele no debe quedarse con el dinero. No hay en la API un payout SPEI para reenviarlo, y retenerlo sería custodia de fondos.

pey sí deja registrar una CLABE y elegirla como destino de cada cobro:

| Paso | Llamada | Para qué |
| --- | --- | --- |
| Alta | `POST /bank-account` con `alias`, `name`, `clabe`, `entity: PERSON` | La cuenta nace `PENDING` |
| Estado | `GET /bank-account/{id}` y el webhook `bank.account.updated` | Pasa a `ACTIVE` (hasta 5 días hábiles) o `ERROR` (el webhook no avisa el error: hay que consultar) |
| Push | `POST /codi/pn` | `amount` en pesos, `phoneNumber` de 10 dígitos, `concept`, `expiration` 360, `numRef` de 7 dígitos, `metadata.paymentId`, `bankAccountId` |
| QR | `POST /codi/qr` | Mismos datos, `generateImage: true`. Cáele dibuja el QR con el `qrString` si el PNG no sirve |
| Verdad | `GET /transaction/{id}` | `PENDING` o `PAID`. El webhook avisa; esta consulta confirma antes de dar por vencido un cobro |
| Aviso | `codi.pn.payment_received`, `codi.qr.payment_received` | Standard Webhooks. Se deduplica por `webhook-id` |

**Decisión:** una sola API key y una CLABE por persona. Cada cobro lleva el `bankAccountId` de quien recibe. Si esa cuenta no está `ACTIVE`, el cargo no sale. No hay un plan B que cobre a la cuenta de la plataforma.

Qué no usamos: los links de pago. Liquidan a la cuenta de la API key y no aceptan `bankAccountId`.

Tradeoffs:

- Cáele nunca toca el dinero. Quien paga ve el concepto y el abono entra a la cuenta de su amigo.
- Banxico tarda hasta 5 días hábiles en activar una CLABE nueva. Para el hackatón, `PEY_MODE=mock` la marca activa al momento.
- pey publica una CLABE de prueba que se activa el mismo día (`012180015826225713`, a nombre de Ramón Orraca Lascurain). **Esos pagos no se devuelven.** Solo sirve con montos de un centavo (`DEMO_CHARGE_CENTS=1`) y hay que registrarla como cuenta de quien recibe.
- La API no trae llave de idempotencia. No reintentamos un `POST` a ciegas. Guardamos el `transactionId` en cuanto pey responde. Si el push venció, `GET /transaction/{id}` confirma que sigue `PENDING` antes de crear otro. El webhook se procesa una vez por `webhook-id`; si fallamos a la mitad, borramos el evento y respondemos 500 para que pey reintente.
- Un QR puede pagarse más de una vez. El segundo aviso queda como pago extra y no vuelve a saldar la deuda.
- En demo, el monto que ve el grupo es el real y el que viaja a pey es `DEMO_CHARGE_CENTS`. El webhook se compara contra el monto cobrado, no contra la deuda.

El cliente está alineado con Pa' llevar (`breakaway-ai/pa-llevar`): `src/lib/pey/client.ts`, `webhook.ts`, `sign.ts`, `qr-image.ts` y `scripts/smoke-charge.ts`.

## Migración

Aplica, en orden, en el SQL editor del proyecto `webnxjozppmkeuylsvdj`:

1. `supabase/migrations/0001_init.sql` (si aún no está)
2. `0002`, si ya la corriste en ese proyecto (columnas de aviso en approvals y transfers). No está en este repo.
3. `supabase/migrations/0003_web_split.sql`

`0003` es **destructiva con los datos de prueba**. Borra las tablas de WhatsApp y la resolución grupal (y con ellas las columnas de `0002`). Borra grupos, miembros, gastos y actividad, y los vuelve a crear para el modelo nuevo. Los perfiles se quedan: se les agrega `email` (copiado de Auth) y el celular deja de ser obligatorio. No la vuelvas a correr cuando ya haya grupos de verdad.

En Authentication desactiva *Confirm email*, o deja `/auth/callback` en las Redirect URLs.

```bash
node scripts/seed-supabase.mjs
```

Eso crea a Vale, Ana y Luis ya confirmados, con correo real (`vale@caele.app` y compañía). Los grupos, en Supabase, se arman desde la app. En mock no hace falta: la semilla se escribe sola la primera vez.

El bucket privado `receipts` lo crea `0003`. Lo escribe el servidor con la service role.

## Variables

Están en `.env.example`, sin secretos.

| Variable | Demo en Vercel | Para qué |
| --- | --- | --- |
| `DATA_MODE` | `supabase` | `mock` usa JSON local. `supabase` usa Postgres |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://webnxjozppmkeuylsvdj.supabase.co` | URL del proyecto |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | la anon / publishable | Cliente y Realtime. Es pública |
| `SUPABASE_SERVICE_ROLE_KEY` | la service role | Escrituras del servidor. Nunca al navegador |
| `APP_URL` | `https://caele-gamma.vercel.app` | Origen público, sin diagonal final. Si se omite, se usa `VERCEL_PROJECT_PRODUCTION_URL` |
| `PEY_MODE` | `mock` | `mock` no llama a api.pey.mx y muestra **Simular pago CoDi**. `live` cobra de verdad |
| `PEY_API_KEY` | solo si `live` | `Authorization: Bearer` contra pey |
| `PEY_WEBHOOK_SECRET` | el `whsec_…` | Firma Standard Webhooks. También firma la simulación |
| `DEMO_CHARGE_CENTS` | `1` | Centavos que viajan a pey. Vacía cobra la deuda real |
| `AI_GATEWAY_API_KEY` | opcional | Lee la foto del ticket |
| `AI_GATEWAY_MODEL` | `anthropic/claude-sonnet-5.5` | Id `proveedor/modelo` del gateway |
| `SESSION_SECRET` | no hace falta en live | Solo firma la cookie cuando `DATA_MODE=mock` |

Quita de Vercel `WHATSAPP_MODE`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `META_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_GRAPH_VERSION` y `BOT_WHATSAPP`. Ya no se leen.

En pey, el webhook de la API key apunta a `{APP_URL}/api/pey`.

## Despliegue en Vercel

El repo es `breakaway-ai/Caele`. Vercel despliega desde `main` en [caele-gamma.vercel.app](https://caele-gamma.vercel.app). Aplica `0003` antes de usar esa URL con el código nuevo, y corre el seed si quieres las tres cuentas de demo.

## Qué falta para cobrar de verdad

1. `0003` aplicada, `DATA_MODE=supabase`, y *Confirm email* desactivado (o el callback `/auth/callback` en las Redirect URLs).
2. API key de pey con cuenta CoDi, `PEY_MODE=live`, secreto del webhook y la URL pública. Quitar `DEMO_CHARGE_CENTS` cuando ya no sea demo.
3. Cada quien registra su CLABE y espera a que Banxico la pase a `ACTIVE` (hasta 5 días hábiles).
4. `AI_GATEWAY_API_KEY` si quieren que la foto del ticket llene el formulario.

El material para el jurado está en `docs/entrega/`.

## Ilustraciones

Los emojis 3D (bolsa de dinero, moneda, ticket, taco, apretón de manos, confeti y teléfono) son [Fluent Emoji 3D](https://github.com/microsoft/fluentui-emoji) de Microsoft, licencia MIT. Los archivos optimizados en WebP viven en `public/emoji/`, junto con el texto de la licencia. Copyright (c) Microsoft Corporation.
