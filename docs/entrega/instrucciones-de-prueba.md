# Instrucciones para probar Cáele

Tiempo estimado: 5 minutos. Costo: un centavo por cobro (modo demostración). El saldo del grupo se ve en pesos.

## Lo que necesitas

- Un navegador. En el teléfono se ve igual.
- Para un cobro real: la app de un banco mexicano con CoDi activado (BBVA, Banorte, Santander, Citibanamex, HSBC, Nu, etc.). En la demo desplegada también puedes simular el aviso de pey, sin banco.

Datos de acceso:

- Demo pública: https://caele-gamma.vercel.app
- Entrar: https://caele-gamma.vercel.app/entrar
- Usuario y contraseña de prueba: se entregan al enviar el proyecto, solo para el jurado. No están en este documento.

## 1. Entra

1. Abre https://caele-gamma.vercel.app/entrar.
2. Abre **Cuentas de prueba para explorar** y entra con **Vale**.
3. Llegas a **Tus cuentas**, con **Te deben** y **Debes**.

## 2. Mira un grupo

1. Abre **Viaje a Oaxaca** (o el grupo que esté en la demo).
2. Revisa **Quién le debe a quién** y la lista de gastos.
3. Apaga y prende **Simplificar deudas**. Cambia quién le paga a quién, no el total.

## 3. Apunta un gasto

1. Toca **Agregar gasto**.
2. Elige quién pagó, un monto chico y partes iguales. Guarda.
3. Si quieres la foto: en el mismo formulario súbela, o usa **Escanear ticket**. Sin llave de AI Gateway el monto se escribe a mano y la foto igual se guarda.

## 4. Cobra con CoDi

1. En una deuda, toca **Cobrar con CoDi** o **Pagar con CoDi**.
2. En vivo se ve el monto del grupo y el QR, sin un aviso de demo. El centavo viaja a pey por `DEMO_CHARGE_CENTS=1`.
3. Toca **Simular pago CoDi**. El estado pasa a pagado y el saldo baja. Tócalo otra vez: no se vuelve a descontar.

Ese botón solo aparece con `PEY_MODE=mock`. Firma el mismo webhook que pey. No hay un atajo que marque pagado por dentro.

Si el despliegue está en `PEY_MODE=live`, autoriza el cobro de un centavo en la app del banco, o escanea el QR. El saldo cambia cuando pey avisa.

**Registrar pago en efectivo** mueve el saldo sin pey, para cuando ya se pagaron por fuera.

## 5. La CLABE

En **Cuenta** se ve el estado de la CLABE: en validación, activa o error. En mock, registrarla la deja activa al momento. Si todavía no está activa, el cobro igual sale y llega a la cuenta de respaldo. Solo quien cobra ve esa nota.

## Qué revisar del uso de CoDi

- El cobro se genera con `POST /codi/pn` al celular de quien debe, y con `POST /codi/qr` como respaldo.
- Si quien cobra ya tiene CLABE activa, el destino es su `bankAccountId`. Si no, el cobro sale sin `bankAccountId` y llega a la cuenta de respaldo de Cáele. Solo quien cobra ve esa nota.
- El saldo solo se mueve cuando llega el webhook firmado de pey y el monto coincide con lo enviado.
- Un webhook repetido no vuelve a descontar.
- Si el webhook no llega, el sistema consulta `GET /transaction/{id}` antes de vencer el cobro.

## Cobro en vivo

`PEY_MODE=live`, `PEY_API_KEY` y `DEMO_CHARGE_CENTS=1`. `PEY_WEBHOOK_SECRET` puede ir vacío: el cobro se confirma consultando a pey, no esperando el webhook. Registrar la CLABE llama a `POST /bank-account` y queda en activación hasta 5 días hábiles. Mientras tanto el cobro entra a la cuenta de Cáele.

## Correr el código (opcional)

```bash
npm install
cp .env.example .env.local
npm test
npm run typecheck
npm run build
npm run dev
```

Con los valores de `.env.example` no hace falta Supabase ni pey. La primera visita crea `.data/caele.json`. El esquema de la base está en `supabase/migrations/`.
