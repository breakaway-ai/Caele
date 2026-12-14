# Declaración de componentes previos y de terceros

## Componentes previos

**No hay componentes previos.** Todo el código, el diseño, los textos y la base de datos de Cáele se construyeron durante el Periodo de Construcción del Hackatón México 2026. El primer commit del repositorio es del 8 de diciembre de 2026 y el historial completo está disponible para verificación.

El proyecto no se ha presentado en otros concursos, programas ni aceleradoras.

El cliente de pey sigue el mismo contrato que el de Pa' llevar, del mismo equipo: push, QR, CLABE, consulta y webhooks firmados. El código de Cáele se escribió en este repositorio.

## Servicios de terceros

| Servicio | Para qué se usa |
| --- | --- |
| API de pey | Generar cobros CoDi (push y QR) solo hacia una CLABE `ACTIVE`, dar de alta la CLABE, consultar `GET /bank-account/{id}` y las transacciones, y recibir webhooks de pago. |
| Supabase | Base de datos Postgres, autenticación y tiempo real. En local se puede correr sin ella. |
| Vercel | Alojamiento de la aplicación. |
| Vercel AI Gateway (AI SDK, modelo Claude) | Opcional. Lee la foto del ticket y propone el monto. |

## Software libre

| Paquete | Licencia |
| --- | --- |
| Next.js, React | MIT |
| Tailwind CSS | MIT |
| shadcn/ui | MIT |
| @supabase/supabase-js, @supabase/ssr | MIT |
| ai (AI SDK de Vercel) | Apache-2.0 |
| canvas-confetti | ISC |
| standardwebhooks | MIT |
| zod, qrcode, lucide-react | MIT |
| TypeScript, ESLint, Vitest (solo desarrollo) | Apache-2.0 / MIT |
| Tipografías Geist e Instrument Serif | SIL Open Font License |
| Fluent Emoji 3D (Microsoft) | MIT. Gráficos en `public/emoji/`. Copyright (c) Microsoft Corporation. |

## Herramientas de inteligencia artificial

El código se escribió con ayuda de agentes de programación. El equipo revisó el resultado y responde por él.
