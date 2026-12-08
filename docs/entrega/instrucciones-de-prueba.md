# Cómo probar Cáele

No hacen falta llaves de Supabase, pey ni Meta. El modo de fábrica es mock.

## Preparar

```bash
cp .env.example .env.local
npm install
npm test
npm run dev
```

Abre http://localhost:3000. En *Entrar* hay tres botones: Vale, Ana y Luis. La contraseña escrita es `caele-demo`.

`npm test` cubre la división (igual, exacto, porcentaje, partes), la simplificación de deudas, la CLABE, los teléfonos, el lector de frases y los webhooks de pey: firma inválida, reenvío duplicado, monto corto, pago extra de un QR, reintento cuando el proceso falla, y el alta de cuenta. También corre la resolución completa en mock: aprobar, cobrar un centavo y marcar pagado una sola vez.

## Recorrido

1. Entra como Vale. En inicio ves cuánto debe y cuánto le deben, juntando Oaxaca y el depa.
2. Abre *Viaje a Oaxaca*. Los saldos cierran en cero entre todos. El plan son tres pagos hacia Ana.
3. Apunta un gasto, cámbialo y bórralo. Mientras no haya una resolución abierta, se puede.
4. *Proponer resolución*. Vale queda aprobada. Ana, Luis y Sofi no.
5. Entra como Ana y como Luis y pica *Apruebo*. Ana es quien tiene la CLABE de demo en estado activo: por eso el cobro puede salir a su nombre.
6. En *Chat*, elige hablar como Sofi Beltrán y manda `apruebo`. También puedes preguntarle `¿cuánto debo?` o `pagué 80 de café entre Vale y yo` y contestar `sí`.
7. Vuelve a la resolución. El estado es *Cobrando con CoDi*. Cada tarjeta dice la deuda real y ofrece *Simular pago CoDi*. El cargo que se simula es de $0.01 porque `DEMO_CHARGE_CENTS=1`.
8. Simula los tres pagos. La resolución queda saldada y, en el chat de Ana, hay un aviso por cada abono.
9. Picar otra vez el mismo pago no duplica: el webhook trae otro id, pero el cobro ya está pagado y se ignora como pago extra.
10. En *Tú* se registra una CLABE. En mock pasa a activa al momento y no guardamos los 18 dígitos. *Reiniciar datos de demo* vuelve a la semilla.

Si propones saldar el *Depa* antes de que Vale tenga CLABE activa, su cobro queda bloqueado a propósito. No se manda a la cuenta de la plataforma. Registra la CLABE de Vale y usa *Reenviar cobros*.

## Con pey y Meta de verdad

1. Aplica `supabase/migrations/0001_init.sql` y `supabase/migrations/0002_whatsapp_notify.sql`.
2. Llena las variables de Supabase y pon `DATA_MODE=supabase`. En Auth, desactiva *Confirm email*.
3. Crea la API key en el portal de pey, pon `PEY_MODE=live`, el secreto, y el webhook en `https://tu-dominio/api/pey`.
4. Deja `DEMO_CHARGE_CENTS=1` para no quemar dinero. La CLABE de prueba que pey documenta (`012180015826225713`) se activa el mismo día y **no devuelve los pagos**.
5. Para WhatsApp sigue el checklist del README: `WHATSAPP_MODE=live`, token permanente de System User, phone number id, WABA id, secreto y verify token. El webhook es `https://caele-gamma.vercel.app/api/whatsapp`, suscrito a `messages`. Crea las plantillas con `node scripts/create-whatsapp-templates.mjs` y espera a que Meta las apruebe. Los textos están en `docs/whatsapp-plantillas.md`.
6. `POST /api/dev/pey/confirm` con `{ "transferId": "..." }` solo existe en mock. En live el pago lo marca el webhook o `GET /transaction/{id}` al abrir la resolución.

## Qué mirar si algo no cuadra

- Un cobro *bloqueado* es una CLABE que no está `ACTIVE`. Es el comportamiento esperado.
- Sin `AI_GATEWAY_API_KEY` el bot no lee fotos reales. El botón *Ticket de ejemplo* sí deja un borrador de $186 para confirmar.
- El simulador de WhatsApp solo deja hablar como otra persona cuando `WHATSAPP_MODE=mock`.
