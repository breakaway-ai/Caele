# Cáele

**Cuentas claras, amistades largas.**

Cáele parte la cuenta del viaje, la renta o la cena y la cobra con CoDi, sin comisión. Alguien apunta lo que pagó y cómo se parte. El grupo ve quién le debe a quién. Quien debe toca pagar y le llega el cobro a la app de su banco. El dinero entra a la CLABE de quien lo recibe. Cáele no lo guarda. «Cáele» es el «ánimo, pon tu parte».

El cobro usa el API de Pey así. `POST /bank-account` da de alta la CLABE de quien recibe; el cobro no sale si esa cuenta no está `ACTIVE`. `POST /codi/pn` manda la notificación al celular de quien debe. Si no llega o el cobro vence, `POST /codi/qr` pide el código y Cáele muestra el QR. El saldo solo se mueve cuando llega el webhook firmado `codi.pn.payment_received` o `codi.qr.payment_received` y el monto coincide. Si ese aviso no llega, consultamos `GET /transaction/{id}` antes de dar el cobro por vencido. En la demo cada cobro es de un centavo y el grupo sigue viendo el monto en pesos.
