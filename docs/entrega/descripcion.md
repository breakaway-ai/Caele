# Cáele — descripción para el Hackatón México 2026

**Cuentas claras, amistades largas.**

Cáele es una forma mexicana de partir la cuenta. El viaje a Oaxaca, la renta del depa, los tacos de la noche: alguien pagó, los demás deben, y nadie quiere ser quien persigue el SPEI por el grupo de WhatsApp.

## El problema

Las apps de gastos dividen bien y cobran mal en México. El saldo queda claro y el dinero no se mueve. Mandar la CLABE a mano, recordar el monto y avisar que ya cayó son tres pasos que se caen. Quien no tiene la app ni se entera.

## Qué hace

1. Te identificas con tu celular de 10 dígitos.
2. Armas un grupo y metes a tus cuates con nombre y teléfono. No necesitan cuenta.
3. Apuntas el gasto: quién pagó, cuánto, de qué, cuándo, y cómo se parte (igual, montos, porcentajes o partes).
4. Cáele deja el menor número de transferencias. Por grupo, y también entre todos tus grupos.
5. Alguien propone la resolución. Cada quien aprueba en la web o contesta `apruebo` en WhatsApp.
6. Cuando todos dijeron que sí, el bot le dice a cada deudor cuánto y a quién, y pey le manda un cobro CoDi a la app de su banco. El dinero entra a la CLABE de quien recibe, no a la de Cáele.
7. El webhook marca el pago, la pantalla se actualiza y el bot le avisa a quien cobró.

También se puede decir por el chat: `pagué 450 de tacos entre Ana, Luis y yo`, o mandar la foto del ticket. El bot confirma antes de guardar. `¿Cuánto debo?` contesta con los saldos.

## Por qué pesa en el jurado

- **CoDi de verdad (30%).** Push `POST /codi/pn`, QR de respaldo `POST /codi/qr`, consulta `GET /transaction/{id}`, webhooks firmados con Standard Webhooks, idempotencia por `webhook-id` y alta de CLABE con `POST /bank-account`. En la demo el cobro es de un centavo y hay un modo mock con el botón *Simular pago CoDi*, que ejercita el mismo webhook.
- **Impacto (25%).** Cualquier mesa, viaje o depa. Quien no baja la app igual recibe el WhatsApp y puede aprobar y pagar.
- **Ejecución, UX y originalidad (15% cada uno).** Next.js, Supabase con RLS, bot con el AI SDK, y una cuenta que se siente a libreta de la cuadra, no a otro dashboard morado.

## El punto del dinero

pey, por omisión, cobra a la cuenta de la API key. Cáele registra la CLABE de cada persona y manda `bankAccountId` en el cobro, así el abono es directo. Si esa cuenta todavía no está activa con Banxico, el cobro no sale: no usamos la plataforma como alcancía. El detalle y los tradeoffs están en el README.
