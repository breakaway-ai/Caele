# Cómo probar Cáele

Dos caminos. El primero no pide llaves. El segundo es el sitio desplegado, después de aplicar la migración.

## En tu máquina

```bash
git clone <este repo>
cd Caele
cp .env.example .env.local
npm install
npm run dev
```

Abre http://localhost:3000.

`DATA_MODE=mock` y `PEY_MODE=mock` vienen en `.env.example`. No hace falta Supabase ni pey. La primera visita crea `.data/caele.json` con el viaje a Oaxaca y el depa.

| Persona | Correo | Contraseña | Notas |
| --- | --- | --- | --- |
| Vale Mendoza | vale@caele.app | caele-demo | Debe en Oaxaca, le deben en el depa |
| Ana Ruiz | ana@caele.app | caele-demo | CLABE activa en la demo |
| Luis Ortega | luis@caele.app | caele-demo | Sin CLABE: no puede recibir CoDi todavía |
| Sofi Beltrán | sofi@caele.app | — | Sin cuenta. Regístrate con ese correo para reclamar su lugar |

En la portada, **Entrar** y luego **Entrar como Vale**.

### Recorrido

1. Inicio: **Te deben** y **Debes**. Abre **Viaje a Oaxaca**.
2. Mira las deudas. Apaga y prende **Simplificar deudas**: cambia quién le paga a quién, no el total.
3. **Agregar gasto**. Elige quién pagó, partes iguales o montos, y guarda. Edítalo o bórralo.
4. Si quieres la foto: en el mismo formulario súbela. Sin `AI_GATEWAY_API_KEY` verás que hay que escribir el monto; la foto igual se guarda.
5. En una deuda donde Vale le debe a Ana, **Pagar con CoDi**.
6. Debe verse el QR, el aviso del centavo de demo y **Simular pago CoDi**. Tócalo. El estado pasa a pagado y el saldo baja. Tócalo otra vez: no se vuelve a descontar.
7. **Registrar pago en efectivo** en otra deuda. El saldo se mueve sin pey.
8. Copia el enlace de invitación. Ábrelo en una ventana privada: pide cuenta. Si te registras como Sofi (`sofi@caele.app`), entras al grupo que ya tenía su nombre.
9. En **Cuenta**, el estado de la CLABE. En mock, registrarla la deja activa al momento. El texto dice que Banxico puede tardar hasta 5 días hábiles.
10. Ana puede entrar y ver el pago del otro lado. Luis, si intentas pagarle con CoDi, ve que su CLABE no está activa: el cobro no sale.

`npm test` cubre la división, la simplificación, el saldado y el webhook.

## En https://caele-gamma.vercel.app

Antes de juzgar el despliegue:

1. Aplica `supabase/migrations/0003_web_split.sql` en el proyecto `webnxjozppmkeuylsvdj`. Es destructiva con los datos de prueba: borra WhatsApp, la resolución grupal (y las columnas de `0002`) y rearma grupos y gastos. Los perfiles se conservan y ganan correo. No la corras dos veces cuando ya haya datos reales.
2. En Authentication, desactiva **Confirm email**.
3. En Vercel: `DATA_MODE=supabase`, `PEY_MODE=mock`, `DEMO_CHARGE_CENTS=1`, las tres llaves de Supabase y `PEY_WEBHOOK_SECRET`. Quita las variables `WHATSAPP_*`, `META_APP_SECRET` y `BOT_WHATSAPP`.
4. `node scripts/seed-supabase.mjs` con la service role, para crear a Vale, Ana y Luis. Los grupos se crean en la app (la historia de Oaxaca vive en el modo mock).

El botón **Simular pago CoDi** solo aparece con `PEY_MODE=mock`. Para un cobro real: `PEY_MODE=live`, `PEY_API_KEY`, el webhook de pey apuntando a `https://caele-gamma.vercel.app/api/pey`, y una CLABE que Banxico ya haya pasado a `ACTIVE`. Con la CLABE de prueba de pey usa solo un centavo: ese dinero no regresa.

## Qué debe verse

- Portada en español, con la frase, los tres pasos y CoDi.
- Saldos en pesos mexicanos.
- Un cobro que no se marca pagado hasta el webhook.
- Un pago en efectivo que sí mueve el saldo al momento.
- La CLABE con estado, y la frase de los 5 días hábiles.
