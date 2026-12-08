# Cáele

**Cuentas claras, amistades largas.**

Cáele parte gastos entre cuates y los cobra con CoDi. Alguien apunta lo que pagó (en la app o por WhatsApp), el grupo aprueba saldar, y cada deudor recibe un cobro CoDi que cae en la CLABE de quien debe recibir el dinero.

Hecho para el Hackatón México 2026 (pey, AI Builders México y SpaceXAI). Corre en local sin credenciales de Supabase, pey ni Meta.

## Cómo levantarlo

```bash
cp .env.example .env.local
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) y entra como **Vale**, **Ana** o **Luis**. La contraseña, si la escribes a mano, es `caele-demo`. Sofi Beltrán no tiene cuenta: aprueba por el simulador de WhatsApp.

```bash
npm test
npm run lint
npm run typecheck
```

## Qué hay adentro

- Cuenta con celular mexicano de 10 dígitos. En mock, la sesión es una cookie firmada. Con Supabase, el correo interno es `{celular}@users.caele.app` y la contraseña vive en Auth (desactiva *Confirm email* para entrar al momento).
- Grupos. Una persona puede estar solo con su nombre y celular. Le llegan WhatsApp aunque no tenga cuenta.
- Gastos en centavos: partes iguales, montos exactos, porcentajes o partes. Se editan y se borran. Hay actividad.
- Saldos por grupo y entre todos tus grupos. La simplificación minimiza transferencias (el deudor más grande contra el acreedor más grande, con desempate estable por id).
- Resolución: se propone, cada quien aprueba en la web o con `apruebo` en WhatsApp, y al estar todos de acuerdo salen los cobros CoDi.
- Bot: `pagué 450 de tacos entre Ana, Luis y yo`, foto de ticket (si hay `AI_GATEWAY_API_KEY`), `¿cuánto debo?`. Confirma antes de guardar. Sin llave de IA, un lector de frases en español cubre la demo.
- `PEY_MODE=mock` no llama a api.pey.mx. El botón **Simular pago CoDi** firma un webhook Standard Webhooks y pasa por el mismo handler que producción. `DEMO_CHARGE_CENTS=1` cobra un centavo y deja la deuda del grupo en pesos reales.

La semilla trae *Viaje a Oaxaca* (Vale, Ana, Luis y Sofi) y *Depa* (Vale y Ana).

## Arquitectura

Next.js 16 (App Router), React 19, TypeScript, Tailwind 4. Misma familia que el proyecto hermano: dinero en centavos, cliente pey con `fetch`, webhooks con `standardwebhooks`, bot con el AI SDK y AI Gateway.

```
src/lib/domain     división, deudas, CLABE, teléfonos, frases
src/lib/pey        POST /codi/pn, /codi/qr, /bank-account, GET /transaction, webhooks
src/lib/service    grupos, resolución, bot
src/lib/data       MockRepo (JSON en .data/) o SupabaseRepo
src/app/api/pey    webhook de pey
src/app/api/whatsapp
src/app/api/dev/pey/confirm   solo si PEY_MODE=mock
```

`DATA_MODE=mock` (el default) persiste en `.data/caele.json`. `DATA_MODE=supabase` usa el service role en el servidor, después de comprobar la sesión. Las políticas RLS dejan leer al miembro del grupo y no abren escritura al navegador: así un cliente no puede marcar un pago ni cambiar la CLABE de otro.

La pantalla de resolución se refresca cada 4 segundos. Si hay Supabase, también escucha Realtime en `transfers` y `settlements`.

## CoDi y pey: el dinero no se queda en Cáele

Un cobro de pey, si no dices otra cosa, entra a la cuenta CoDi ligada a la API key: la de la plataforma. Cáele no debe quedarse con la lana de los cuates. No hay en la API un payout SPEI para reenviar ese dinero, y retenerlo nos metería en custodia de fondos.

pey sí deja registrar una CLABE y elegirla como destino de cada cobro (changelog de cuentas bancarias, spec de octubre 2026):

| Paso | Llamada | Para qué |
| --- | --- | --- |
| Alta | `POST /bank-account` con `alias`, `name`, `clabe`, `entity: PERSON` | La cuenta nace `PENDING` |
| Estado | `GET /bank-account/{id}` y el webhook `bank.account.updated` | Pasa a `ACTIVE` (hasta 5 días hábiles) o `ERROR` (el webhook no avisa el error: hay que consultar) |
| Push | `POST /codi/pn` | `amount` en pesos, `phoneNumber` de 10 dígitos, `concept`, `expiration` 900, `numRef` de 7 dígitos, `metadata.transferId`, `bankAccountId` |
| QR | `POST /codi/qr` | Mismos datos, `generateImage: true`, por si no llega la notificación |
| Verdad | `GET /transaction/{id}` | `PENDING` o `PAID`. El webhook avisa; esta consulta confirma |
| Aviso | `codi.pn.payment_received`, `codi.qr.payment_received` | Standard Webhooks. Se deduplica por `webhook-id` |

**Decisión:** modelo de una sola API key y una CLABE por persona. Cada cobro lleva el `bankAccountId` del acreedor. Si esa cuenta no está `ACTIVE`, el cargo queda bloqueado y se le pide la CLABE. No hay plan B que cobre a la cuenta de la plataforma.

Qué no usamos: los links de pago. Liquidan a la cuenta de la API key y no aceptan `bankAccountId`.

Tradeoffs:

- Es el camino más limpio: Cáele nunca toca el dinero. El pagador ve el concepto y el abono entra a la cuenta de su cuate.
- Banxico tarda hasta 5 días hábiles en activar una CLABE nueva. Para el hackatón, `PEY_MODE=mock` la marca activa al momento.
- pey publica una CLABE de prueba que se activa el mismo día (`012180015826225713`, a nombre de Ramón Orraca Lascurain). **Esos pagos no se devuelven.** Solo sirve con montos de un centavo (`DEMO_CHARGE_CENTS=1`) y hay que registrarla como cuenta de quien recibe, sabiendo que la lana no regresa.
- La API no trae llave de idempotencia. No reintentamos un `POST` a ciegas. Guardamos el `transactionId` en cuanto pey responde. Si el push venció, `GET /transaction/{id}` confirma que sigue `PENDING` antes de crear otro. El webhook se procesa una vez por `webhook-id`; si fallamos a la mitad, borramos el evento y respondemos 500 para que pey reintente.
- Un QR puede pagarse más de una vez. El segundo aviso queda como pago extra y no vuelve a saldar la deuda.
- En demo, el monto que ve el grupo es el real y el que viaja a pey es `DEMO_CHARGE_CENTS`. El webhook se compara contra el monto cobrado, no contra la deuda social.

## Migración

Aplica `supabase/migrations/0001_init.sql` en el SQL editor del proyecto, o con la CLI:

```bash
supabase db push
```

Crea perfiles, grupos, miembros, gastos, actividad, resoluciones, cobros, eventos de pey y el borrador del bot. Activa RLS, deja `pey_events` y los mensajes del bot solo para el service role, y publica `transfers`, `settlements` y `approvals` en Realtime.

`supabase/seed.sql` no inserta usuarios: las columnas de `auth.users` cambian de versión. Con la service role:

```bash
node scripts/seed-supabase.mjs
```

Eso crea a Vale, Ana y Luis ya confirmados. Los grupos se arman desde la app. En mock no hace falta: la semilla se escribe sola la primera vez.

## Variables

Están en `.env.example`, sin secretos. El proyecto de Supabase es el ref **`webnxjozppmkeuylsvdj`** (`https://webnxjozppmkeuylsvdj.supabase.co`).

| Variable | Live en Vercel | Para qué |
| --- | --- | --- |
| `DATA_MODE` | `supabase` | `mock` usa JSON local. `supabase` usa Postgres |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://webnxjozppmkeuylsvdj.supabase.co` | URL del proyecto |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | la anon / publishable | Cliente y Realtime. Es pública |
| `SUPABASE_SERVICE_ROLE_KEY` | la service role | Escrituras del servidor. Nunca al navegador |
| `APP_URL` | `https://tu-dominio` | Origen público, sin diagonal final. Si se omite, se usa `VERCEL_PROJECT_PRODUCTION_URL` (la pone Vercel) |
| `PEY_MODE` | `live` | `mock` no llama a api.pey.mx |
| `PEY_API_KEY` | la API key | `Authorization: Bearer` contra pey |
| `PEY_WEBHOOK_SECRET` | el `whsec_…` | Firma Standard Webhooks. También firma la simulación |
| `DEMO_CHARGE_CENTS` | `1` en la demo, vacía después | Centavos que viajan a pey. Vacía cobra la deuda real |
| `AI_GATEWAY_API_KEY` | la llave del gateway | Tickets y frases libres. Sin ella el bot usa el lector fijo |
| `AI_GATEWAY_MODEL` | `anthropic/claude-sonnet-5.5` | Id `proveedor/modelo` del gateway |
| `WHATSAPP_MODE` | `live` | `mock` deja el simulador en `/app/chat` |
| `WHATSAPP_TOKEN` | token de la Cloud API | Envío de mensajes |
| `WHATSAPP_PHONE_NUMBER_ID` | id del número | Graph API |
| `WHATSAPP_APP_SECRET` | secreto de la app de Meta | Firma `X-Hub-Signature-256` |
| `META_APP_SECRET` | el mismo secreto | Alternativa a `WHATSAPP_APP_SECRET`. Si van las dos, tienen que coincidir |
| `WHATSAPP_VERIFY_TOKEN` | el que pongas en Meta | Verificación del webhook (`hub.verify_token`) |
| `WHATSAPP_GRAPH_VERSION` | `v25.0` | Versión de Graph |
| `BOT_WHATSAPP` | opcional | Número del bot, solo dígitos, para un enlace `wa.me`. La app no lo lee hoy |
| `SESSION_SECRET` | no hace falta en live | Solo firma la cookie cuando `DATA_MODE=mock` |

En pey, el webhook de la API key apunta a `{APP_URL}/api/pey`. En Meta, el de WhatsApp apunta a `{APP_URL}/api/whatsapp` y el verify token es `WHATSAPP_VERIFY_TOKEN`.

## Despliegue en Vercel

El repo de la org es `breakaway-ai/caele`, igual que `breakaway-ai/pa-llevar`: Vercel despliega desde GitHub. En el proyecto de Vercel pon las variables de la tabla con los valores de la columna Live. Aplica `supabase/migrations/0001_init.sql` en el proyecto `webnxjozppmkeuylsvdj` antes del primer uso real, y en Authentication desactiva *Confirm email* (o deja el callback `/auth/callback` en las Redirect URLs).

## Qué falta para producción

1. Aplicar la migración en Supabase `webnxjozppmkeuylsvdj`, `DATA_MODE=supabase`, y desactivar la confirmación de correo (o dejar el callback `/auth/callback`).
2. API key de pey con cuenta CoDi, `PEY_MODE=live`, secreto del webhook y la URL pública. Quitar `DEMO_CHARGE_CENTS` cuando ya no sea demo.
3. Cada quien registra su CLABE y espera a que Banxico la pase a `ACTIVE`.
4. App de Meta en modo live: token, phone number id, secreto y webhook. `WHATSAPP_MODE=live`.
5. `AI_GATEWAY_API_KEY` si quieren lectura de tickets y frases libres.
6. Conectar el repo a Vercel. `APP_URL` puede omitirse si existe `VERCEL_PROJECT_PRODUCTION_URL`.

El material para el jurado está en `docs/entrega/`: descripción, guion de 3 minutos y cómo probarlo.
