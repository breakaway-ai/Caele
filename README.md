<p align="center">
  <img src="docs/readme/palma.png" alt="Palma abierta que recibe una moneda." width="160">
</p>

# Cáele

**Cuentas claras, amistades largas.**

Cáele parte la cuenta del viaje, la renta o la cena y la cobra con CoDi. Alguien apunta lo que pagó, el grupo ve quién le debe a quién, y quien debe paga desde la app de su banco. Si la CLABE de quien cobra ya está activa, el dinero entra a su banco. Mientras Banxico la valida, el cobro llega a la cuenta de respaldo de Cáele. Eso se le dice a quien cobra, en su cuenta.

Hecho para el Hackatón México 2026.

- Apuntas el gasto y cómo se parte.
- El grupo ve **te deben** y **debes**.
- Quien debe recibe un cobro CoDi en su banco, con QR de respaldo, a través del API de pey.
- El saldo se mueve cuando pey avisa el pago y el monto coincide.

La entrada es correo y contraseña, en [/entrar](https://caele-gamma.vercel.app/entrar). La contraseña de la demo no se escribe en este repositorio.

## Qué hace

Cáele deja la cuenta clara y el cobro en el mismo lugar, sin comisión.

1. **La cuenta.** Te registras con correo y contraseña. El celular de 10 dígitos queda en el perfil: el push de CoDi lo necesita.
2. **El grupo.** Amigos, roomies o el viaje. Quien todavía no tiene cuenta entra con nombre y correo o celular. Un enlace `/unirse/…` le deja reclamar su lugar al registrarse.
3. **El gasto.** Quién pagó (una persona o varias), cuánto, de qué y cómo se parte: partes iguales, montos, porcentajes o partes. Se puede subir la foto del ticket. Con AI Gateway, la foto propone el monto; si no hay llave, el monto se escribe a mano y la foto igual se guarda. También se puede escanear el ticket renglón por renglón.
4. **El saldo.** **Te deben** y **debes**, por grupo, por amigo y en total. Cada grupo puede simplificar las deudas para que haya menos transferencias.
5. **Cobrar con CoDi.** Quien debe toca **Pagar con CoDi** o quien cobra toca **Cobrar con CoDi**. El push sale con `POST /codi/pn` y el QR con `POST /codi/qr`. Si la CLABE ya está activa, el destino es esa cuenta. Si no, el cobro sale sin `bankAccountId` y llega a la cuenta de respaldo de Cáele. Si ya se pagaron por fuera, **Registrar pago en efectivo** mueve el saldo. El pago CoDi queda saldado cuando pey lo confirma y el monto coincide.

Durante el Hackatón México 2026, cada cobro CoDi es de $0.01. El saldo del grupo se sigue viendo en pesos.

<p align="center">
  <img src="docs/readme/portada.png" alt="Portada de Cáele: Pon tu parte. Cobra la tuya." width="100%">
</p>

## Entrega del Hackatón México 2026

El cierre es el 15 de diciembre de 2026 a las 23:59, hora de CDMX. El usuario y la contraseña de prueba no están en este documento: se entregan al enviar el proyecto, solo para el jurado.

| Qué | Dónde |
| --- | --- |
| Demo pública | https://caele-gamma.vercel.app |
| Entrar | https://caele-gamma.vercel.app/entrar |
| Descripción del proyecto | [docs/entrega/descripcion.md](docs/entrega/descripcion.md) |
| Instrucciones para probarlo | [docs/entrega/instrucciones-de-prueba.md](docs/entrega/instrucciones-de-prueba.md) |
| Componentes previos y de terceros | [docs/entrega/componentes.md](docs/entrega/componentes.md) |
| Integrantes | [docs/entrega/integrantes.md](docs/entrega/integrantes.md) |
| Guion del video | [docs/entrega/guion-video.md](docs/entrega/guion-video.md) |
| Índice de la entrega | [docs/entrega/README.md](docs/entrega/README.md) |

<p align="center">
  <img src="docs/readme/cuentas.png" alt="Inicio de la app: te deben y debes." width="100%">
</p>

## Arquitectura

```
navegador ──▶ app ──▶ servicios ──▶ pey (CoDi push / QR / CLABE)
                                    ▲
banco del amigo ──▶ pey ──▶ /api/pey (webhook firmado) ──▶ saldo
```

El dinero se maneja en centavos. La lectura del ticket, si hay llave, usa el AI SDK con Vercel AI Gateway. El modelo por defecto es `anthropic/claude-sonnet-5.5`.

| Carpeta | Qué hay |
| --- | --- |
| `src/lib/pey` | Cliente de pey: push, QR, CLABE, consulta y webhooks firmados. |
| `src/lib/domain` | División, deudas, simplificar, CLABE y teléfonos. |
| `src/lib/service` | Cuentas, grupos, gastos, saldos y cobros. |
| `src/lib/data` | `MockRepo` (JSON en `.data/`) o `SupabaseRepo`. |
| `src/lib/ai` | Lectura de la foto del ticket. |
| `src/app/api/pey` | Webhook de pey. |
| `src/app/api/recibos` | La foto del ticket. |
| `src/app/api/dev/pey/confirm` | Simula el webhook. Solo con `PEY_MODE=mock` y el header `x-pey-mock-secret`. |
| `supabase/migrations` | Esquema de Postgres. El navegador no escribe: las políticas dejan leer al miembro del grupo. |

<p align="center">
  <img src="docs/readme/grupo.png" alt="Grupo Viaje a Oaxaca, con deudas y gastos." width="100%">
</p>

## Desarrollo

```bash
npm install
cp .env.example .env.local
npm run dev
npm test
npm run typecheck
npm run build
```

Requiere Node.js 22 o superior. Con los valores de `.env.example` no hace falta Supabase ni pey: la primera visita crea `.data/caele.json`.

## Configuración

1. **Local.** `DATA_MODE=mock` y `PEY_MODE=mock`. El botón **Simular pago CoDi** firma el mismo webhook que producción. `POST /api/dev/pey/confirm` además pide el header `x-pey-mock-secret` con el valor de `PEY_MOCK_SECRET`. En `PEY_MODE=live` esa ruta responde 404.
2. **Supabase.** Aplica, en orden, `supabase/migrations/0001_init.sql`, `0003_web_split.sql`, `0004_receipt_items.sql`, `0005_receipt_extras.sql` y `0006_read_indexes.sql`. `0003` rearma grupos y gastos: no la vuelvas a correr cuando ya haya datos de verdad. En Authentication desactiva *Confirm email*, o deja `{APP_URL}/auth/callback` en las Redirect URLs. `node scripts/seed-supabase.mjs` crea las cuentas de la demo.
3. **Variables.** Las de `.env.example`. `DEMO_CHARGE_CENTS=1` hace que el cobro a pey sea de un centavo y el grupo siga viendo el monto real. En Vercel, si `APP_URL` queda en localhost, el deploy usa `https://$VERCEL_PROJECT_PRODUCTION_URL`.
4. **pey.** El webhook de la API key apunta a `https://TU_DOMINIO/api/pey` para `codi.pn.payment_received`, `codi.qr.payment_received` y `bank.account.updated`. El secreto va en `PEY_WEBHOOK_SECRET`.

### Cobro en vivo, con un centavo

Para el hackatón: `PEY_MODE=live`, `PEY_API_KEY` de la cuenta pey que ya tiene CLABE activa, y `DEMO_CHARGE_CENTS=1`. Cada cobro es de un centavo. `PEY_WEBHOOK_SECRET` es opcional: si no está, `/api/pey` ignora el aviso y no falla. El estado se consulta con `GET /transaction/{id}` y `GET /transaction/codi/qr/{id}` hasta que el cobro se paga o vence.

Sigue siendo una CLABE por persona cuando ya está activa: ese cobro manda `bankAccountId`. Si no hay CLABE activa (no está registrada, el id empieza con `mock_`, o Banxico todavía no la activa), el cobro sale **sin** `bankAccountId` y entra a la cuenta CoDi de la API key. En el pago, `bank_account_id` vacío significa ese destino. No hace falta otra columna.

1. Quien quiera recibir en su banco registra la CLABE en **Tu cuenta**. Eso llama a `POST /bank-account`. La pantalla dice que está en validación, hasta 5 días hábiles. Al abrir **Tu cuenta** se consulta `GET /bank-account/{id}`.
2. Hasta que pase a `ACTIVE`, los cobros de esa persona llegan a la cuenta de respaldo de Cáele. Solo quien cobra ve esa nota, en **Tu cuenta** y en su cobro. Quien paga no la ve.
3. `DEMO_CHARGE_CENTS=1` cobra un centavo en el banco y el grupo sigue viendo el monto en pesos. La app no lo anuncia como demo. Quítala solo cuando ya no quieras cobrar un centavo.

Un cobro dura 360 segundos, lo más corto que pey acepta.

## Seguridad

- El webhook de pey se verifica por firma antes de procesarse. Se atiende una vez por `webhook-id`.
- Un pago solo se marca saldado si el aviso corresponde a un cobro propio y el monto coincide con lo enviado a pey.
- Las escrituras pasan por el servidor. El navegador no puede marcar un pago ni cambiar la CLABE de otra persona.
- Ningún secreto vive en el repositorio ni en variables `NEXT_PUBLIC_`, salvo la URL y la llave anónima de Supabase.

## Ilustraciones

Los emojis 3D (bolsa de dinero, moneda, ticket, taco, apretón de manos, confeti, teléfono, casa y avión) son [Fluent Emoji 3D](https://github.com/microsoft/fluentui-emoji) de Microsoft, licencia MIT. Los archivos en WebP viven en `public/emoji/`, junto con el texto de la licencia. Copyright (c) Microsoft Corporation.
