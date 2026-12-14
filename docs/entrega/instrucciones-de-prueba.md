# Instrucciones para probar Cáele

Tiempo estimado: 5 minutos. Durante el Hackatón México 2026 cada cobro CoDi es de $0.01. El grupo marca el monto real como saldado.

## Lo que necesitas

- Un navegador. En el teléfono se ve igual.
- La app de un banco mexicano con CoDi (BBVA, Banorte, Santander, Citibanamex, HSBC, Nu u otro) y un celular que reciba la notificación.
- La cuenta del jurado. El correo es marco@gmail.com. La contraseña se entrega en el formulario de envío, no en este documento. Esa cuenta ya tiene una CLABE activa para recibir.

App: https://caele-gamma.vercel.app. Entrar: https://caele-gamma.vercel.app/entrar.

## 1. Entra

1. Abre https://caele-gamma.vercel.app/entrar.
2. Escribe el correo marco@gmail.com y la contraseña del formulario.
3. Llegas a **Tus cuentas**, con **Te deben** y **Debes**.

## 2. El grupo y el gasto

1. Abre un grupo que ya exista, o crea uno en **Grupos**.
2. Invita con el enlace o agrega a la persona que va a pagar. Necesita celular de 10 dígitos para el aviso CoDi.
3. Toca **Agregar gasto**. Elige quién pagó, un monto y cómo se parte. Guarda.
4. Si quieres, usa **Escanear ticket**. Sin llave de AI Gateway el monto se escribe a mano y la foto igual se guarda.

## 3. Cobra con CoDi

1. En **Quién le debe a quién**, toca **Cobrar con CoDi** o **Pagar con CoDi**.
2. Antes de confirmar se ve el nombre de quien recibe, los últimos 4 de su CLABE y el texto de que el cobro CoDi es de $0.01.
3. Confirma. Llega un aviso a la app del banco y, en la pantalla, un QR.
4. Autoriza el cobro de $0.01 en la app del banco, o escanea el QR con CoDi.
5. El saldo del grupo baja cuando pey avisa el pago o cuando Cáele consulta el cobro. No hace falta ningún botón de simulación.

Si la CLABE de quien recibe todavía no está activa, **Pagar con CoDi** y **Cobrar con CoDi** quedan deshabilitados. **Efectivo** sigue disponible.

## Qué revisar del uso de CoDi

- El cobro sale con `POST /codi/pn` y con `POST /codi/qr`, y siempre lleva el `bankAccountId` de quien recibe.
- Sin CLABE `ACTIVE` no se crea el cobro.
- El estado se confirma con el webhook, si está configurado, o consultando `GET /transaction/{id}` y `GET /transaction/codi/qr/{id}`.
- Un aviso repetido no vuelve a descontar.
