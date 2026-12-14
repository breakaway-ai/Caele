# Cáele

**Cuentas claras, amistades largas.**

Cáele parte la cuenta del viaje, la renta o la cena y la cobra con CoDi, sin comisión. Alguien apunta lo que pagó y cómo se parte. El grupo ve quién le debe a quién. Quien debe toca pagar y le llega el cobro a la app de su banco. El dinero entra a la CLABE de quien cobra, y solo si ya está activa. «Cáele» es el «ánimo, pon tu parte».

El cobro usa el API de pey así. `POST /bank-account` da de alta la CLABE y queda en validación hasta 5 días hábiles. `GET /bank-account/{id}` consulta si ya está `ACTIVE`. Solo entonces el cobro manda ese `bankAccountId` en `POST /codi/pn` y `POST /codi/qr`. El saldo se confirma con el webhook o consultando `GET /transaction/{id}` y `GET /transaction/codi/qr/{id}`. Durante el Hackatón México 2026 cada cobro CoDi es de $0.01 y el grupo marca el monto real.
