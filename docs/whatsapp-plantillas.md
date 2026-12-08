# Plantillas de WhatsApp

Cáele manda texto libre cuando la persona escribió al bot en las últimas 24 horas. Si no, manda una plantilla UTILITY aprobada. Los cuerpos de abajo son los que usa el código (`src/lib/whatsapp/templates.ts`) y los que crea `scripts/create-whatsapp-templates.mjs`.

Categoría de todas: **Utility**. Idioma de todas: **Spanish (MEX)** / `es_MX`. Los nombres se pueden cambiar con variables de entorno; si no, son los de esta página.

En WhatsApp Manager: **Message templates → Create template**. Categoría Utility, idioma Spanish (MEX), el nombre exacto, el cuerpo exacto y los ejemplos de cada variable. Las variables no pueden ir al principio ni al final, y al enviarlas no pueden llevar saltos de línea.

El botón de respuesta rápida no lleva variable. Cuando la persona lo toca, Meta manda el texto `Apruebo` y el bot lo trata igual que si hubiera escrito `apruebo`.

## caele_aprobacion

Aviso de que alguien propuso saldar. Variables: quién propone, grupo, lo que debes o te deben (una sola línea), liga de la resolución.

```
Cáele: {{1}} quiere saldar el grupo {{2}}. {{3}} Si estás de acuerdo, responde apruebo. Liga para revisar: {{4}}.
```

Botón de respuesta rápida: `Apruebo`.

| Variable | Ejemplo |
| --- | --- |
| `{{1}}` | Vale |
| `{{2}}` | Viaje a Oaxaca |
| `{{3}}` | Le debes $450.00 a Ana. |
| `{{4}}` | https://caele-gamma.vercel.app/app/g/demo/resolucion/demo |

Variable de entorno del nombre: `WHATSAPP_TEMPLATE_APROBACION`.

## caele_cobro

Aviso de cobro CoDi al deudor. Variables: grupo, monto, a quién, nota del cobro (demo o monto real), liga del QR.

```
Cáele: en el grupo {{1}} le debes {{2}} a {{3}}. Te mandamos un cobro CoDi a la app de tu banco. El dinero entra a su cuenta, no a la de Cáele. {{4}} Si no te llega la notificación, abre el QR: {{5}}.
```

| Variable | Ejemplo |
| --- | --- |
| `{{1}}` | Viaje a Oaxaca |
| `{{2}}` | $450.00 |
| `{{3}}` | Ana Ruiz |
| `{{4}}` | El cobro CoDi es por ese monto. |
| `{{5}}` | https://caele-gamma.vercel.app/api/cobros/demo/qr?t=demo |

Variable de entorno del nombre: `WHATSAPP_TEMPLATE_COBRO`.

## caele_saldado

El grupo ya quedó en ceros. Variables: grupo y un detalle corto.

```
Cáele: el grupo {{1}} ya quedó en ceros. {{2}} Cuentas claras.
```

| Variable | Ejemplo |
| --- | --- |
| `{{1}}` | Viaje a Oaxaca |
| `{{2}}` | Todos los cobros CoDi quedaron pagados. |

Variable de entorno del nombre: `WHATSAPP_TEMPLATE_SALDADO`.

## caele_invitacion

Alguien fue agregado a un grupo. Variables: quién invita, grupo, liga del grupo.

```
Cáele: {{1}} te agregó al grupo {{2}}. Ahí partimos los gastos y, cuando toque saldar, te escribimos para que apruebes con apruebo. Entra aquí: {{3}}.
```

| Variable | Ejemplo |
| --- | --- |
| `{{1}}` | Vale Mendoza |
| `{{2}}` | Viaje a Oaxaca |
| `{{3}}` | https://caele-gamma.vercel.app/app/g/demo |

Variable de entorno del nombre: `WHATSAPP_TEMPLATE_INVITACION`.

## caele_pago

Un cobro CoDi ya se pagó y se le avisa a quien recibe. Variables: quién pagó, monto, grupo, referencia.

```
Cáele: {{1}} ya liquidó {{2}} del grupo {{3}} por CoDi. {{4}} El abono quedó registrado.
```

| Variable | Ejemplo |
| --- | --- |
| `{{1}}` | Luis Ortega |
| `{{2}}` | $450.00 |
| `{{3}}` | Viaje a Oaxaca |
| `{{4}}` | Clave de rastreo 1234567890. |

Variable de entorno del nombre: `WHATSAPP_TEMPLATE_PAGO`.

## caele_recordatorio

El cobro no puede salir porque falta la CLABE de quien recibe. Variables: grupo, el pendiente, liga de la cuenta.

```
Cáele: recordatorio del grupo {{1}}. {{2}} Entra a resolverlo: {{3}}.
```

| Variable | Ejemplo |
| --- | --- |
| `{{1}}` | Viaje a Oaxaca |
| `{{2}}` | Luis te debe $450.00, pero el cobro CoDi no sale hasta que registres tu CLABE. |
| `{{3}}` | https://caele-gamma.vercel.app/app/cuenta |

Variable de entorno del nombre: `WHATSAPP_TEMPLATE_RECORDATORIO`.

## Crearlas por la API

Con el token permanente del System User y el id de la cuenta de WhatsApp Business:

```bash
node scripts/create-whatsapp-templates.mjs
```

`node scripts/create-whatsapp-templates.mjs --dry-run` imprime el JSON y no llama a Meta. El idioma sale de `WHATSAPP_TEMPLATE_LANGUAGE` (por omisión `es_MX`).

En WhatsApp Manager cada una tiene que quedar en **Approved** antes de que un envío en vivo funcione. Mientras estén en revisión, el aviso falla, se anota en la resolución y la resolución sigue su curso.
