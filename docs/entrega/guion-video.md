# Guion de 3 minutos

Hablar en español de México, a cámara o con la pantalla. Sin música que tape la voz. El demo corre con `PEY_MODE=mock` y `DEMO_CHARGE_CENTS=1`.

## 0:00 – 0:25 · El problema

“En el viaje a Oaxaca alguien pagó la cabaña, alguien los tacos y alguien el mezcal. La cuenta está en el grupo de WhatsApp y nadie transfiere. Cáele es para eso: cuentas claras, amistades largas. Partes el gasto y lo cobras con CoDi.”

Mostrar la portada, la frase y la cuenta de ejemplo (Vale, Sofi y Luis le deben a Ana).

## 0:25 – 1:05 · La cuenta

Entrar como Vale, sin contraseña.

“Vale, Ana, Luis y Sofi. Sofi no tiene cuenta: le basta el celular.”

Abrir *Viaje a Oaxaca*. Recorrer saldos: tres transferencias, todas hacia Ana. Abrir un gasto (tacos, partes iguales) y enseñar que se puede editar. Si da tiempo, en el chat de Vale: `pagué 120 de nieves entre Ana y yo`, y responder `sí` cuando el bot pida confirmación.

## 1:05 – 2:20 · La resolución, que es el centro

“Saldar no es un botón de ‘ya pagué’. Primero todos están de acuerdo.”

Picar *Proponer resolución*. Vale ya aprobó.

Salir, entrar como Ana (tiene la CLABE de demo activa) y aprobar. Entrar como Luis y aprobar.

Volver al simulador de WhatsApp, hablar como Sofi, y escribir `apruebo`.

“Ya están los cuatro. Ahora sí sale el cobro.”

Abrir la resolución. Enseñar que la deuda sigue siendo la real (ochocientos, doscientos…) y que el cargo CoDi, en la demo, es de un centavo. Decir en voz alta: “El dinero no entra a Cáele. pey cobra a la CLABE de Ana, la que registramos con `bankAccountId`. Si no estuviera activa, el cobro no se manda.”

Picar *Simular pago CoDi* en cada transferencia. La pantalla pasa a pagado, el sello dice saldado, y en el chat de Ana aparece que ya le liquidaron.

## 2:20 – 2:50 · Cómo está hecho

“Por debajo: Next.js, Supabase con RLS, el webhook de pey firmado y deduplicado, y una consulta a `GET /transaction` por si el aviso se pierde. El mismo botón de simular firma un webhook de verdad: no hay un atajo que marque pagado a mano. Sin llaves, todo esto corre en mock.”

## 2:50 – 3:00 · Cierre

“Cáele. Para el Hackatón México 2026. Cuentas claras, amistades largas.”

Dejar la portada o el sello *Saldado*.
