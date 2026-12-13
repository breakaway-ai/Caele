# Cáele

**Cuentas claras, amistades largas.**

Cáele parte la cuenta del viaje, la renta o la cena y la cobra con CoDi, sin comisión. Alguien apunta lo que pagó y cómo se parte. El grupo ve quién le debe a quién. Quien debe toca pagar y le llega el cobro a la app de su banco. Si la CLABE de quien cobra ya está activa, el dinero entra ahí. Mientras Banxico la activa, el cobro entra a la cuenta CoDi de Cáele. «Cáele» es el «ánimo, pon tu parte».

El cobro usa el API de Pey así. `POST /bank-account` da de alta la CLABE y queda activándose hasta 5 días hábiles. Si ya está `ACTIVE`, el cobro manda `bankAccountId`. Si no, sale sin ese campo. `POST /codi/pn` avisa al celular y `POST /codi/qr` deja el código. El saldo se confirma consultando `GET /transaction/{id}` y `GET /transaction/codi/qr/{id}` hasta que se paga o vence. El webhook, si está configurado, se valida con `PEY_WEBHOOK_SECRET`; si no está, se ignora. En el hackatón cada cobro es de un centavo.
