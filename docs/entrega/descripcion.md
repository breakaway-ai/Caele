# Cáele — descripción para el Hackatón México 2026

**Cuentas claras, amistades largas.**

Cáele parte gastos como Splitwise y los cobra con CoDi. El viaje, la renta, la cena: alguien pagó, los demás deben, y saldar es un toque en la app del banco. El dinero va de una cuenta a la otra. Cáele no lo guarda.

«Cáele» es el «ánimo, pon tu parte»: el empujón para que la cuenta no se quede en un chat.

## El problema

Las apps de gastos dividen bien y cobran mal en México. El saldo queda claro y el dinero no se mueve. Mandar la CLABE a mano, recordar el monto y avisar que ya cayó son tres pasos que se caen.

## Qué hace

1. Te registras con correo y contraseña. El celular de 10 dígitos queda en tu perfil: CoDi lo usa para avisarte.
2. Armas un grupo o agregas amigos. Quien no tiene cuenta entra con nombre y correo o celular, y un enlace le deja reclamar su lugar al registrarse.
3. Apuntas el gasto: quién pagó (una persona o varias), cuánto, de qué, cuándo, nota, y cómo se parte (igual, montos, porcentajes o partes). Una foto del ticket puede llenar el formulario.
4. Ves **te deben** y **debes**, por grupo, por amigo y en total. Cada grupo puede simplificar las deudas para que haya menos transferencias.
5. Quien debe toca **Pagar con CoDi**. Le llega el push a su banco y, en pantalla, el QR. Quien cobra puede pedir el mismo cobro. Si ya se pagaron por fuera, **Registrar pago en efectivo** mueve el saldo.
6. El webhook de pey, confirmado con `GET /transaction/{id}`, marca el pago y la pantalla se actualiza al momento.

## Por qué pesa en el jurado

- **CoDi de verdad (30%).** Push `POST /codi/pn`, QR `POST /codi/qr`, consulta `GET /transaction/{id}`, webhooks firmados con Standard Webhooks, idempotencia por `webhook-id` y alta de CLABE con `POST /bank-account`. Cada cobro lleva el `bankAccountId` de quien recibe. En la demo el cobro es de un centavo y **Simular pago CoDi** ejercita el mismo webhook. El cliente es el que ya corre en producción en Pa' llevar: expiración de 360 segundos, timeout de 15 segundos, errores sin secretos.
- **Impacto (25%).** Cualquier mesa, viaje o depa en México. Quien no tiene la app igual queda en el grupo y, al entrar, ve lo que le toca y puede pagar con CoDi a la cuenta de su amigo, sin comisión y sin que el dinero pase por Cáele.
- **Ejecución (15%).** Next.js 16, React 19, TypeScript, Supabase con RLS y Realtime, dinero en centavos, pruebas de división, deudas, saldado y webhook.
- **UX (15%).** Web móvil, shadcn/ui, pesos en MXN, estados vacíos, y una CLABE con estado claro (pendiente, activa o error) y la espera de Banxico escrita en la pantalla.
- **Originalidad (15%).** Splitwise, pero el «settle up» es un cobro CoDi a la cuenta de tu amigo, no una transferencia que alguien tiene que armar a mano.

## El punto del dinero

pey, por omisión, cobra a la cuenta de la API key. Cáele registra la CLABE de cada persona y manda `bankAccountId` en el cobro, así el abono es directo. Si esa cuenta todavía no está activa, el cobro no sale: no usamos la plataforma como alcancía. Banxico puede tardar hasta 5 días hábiles. El detalle está en el README.
