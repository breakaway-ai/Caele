import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CUSTOMER_CARE_WINDOW_MS,
  approvalNotice,
  chargeNotice,
  deliveryChannel,
  isInsideCustomerWindow,
  parseGraphError,
  placeholderCount,
  sanitizeTemplateParam,
  templateCreatePayload,
  templateDefinitions,
  templateLanguage,
  templateName,
  templateSendPayload,
  textSendPayload,
  TEMPLATE_SPECS,
} from "./templates";

const NOW = Date.parse("2026-06-01T18:00:00.000Z");

describe("ventana de 24 h", () => {
  it("trata a quien nunca escribió como fuera de la ventana", () => {
    expect(isInsideCustomerWindow(null, NOW)).toBe(false);
    expect(isInsideCustomerWindow(undefined, NOW)).toBe(false);
    expect(isInsideCustomerWindow("no-es-fecha", NOW)).toBe(false);
    expect(deliveryChannel(null, NOW)).toBe("template");
  });

  it("deja texto libre justo antes de 24 h y plantilla al cumplirse", () => {
    const inside = new Date(NOW - CUSTOMER_CARE_WINDOW_MS + 1).toISOString();
    const edge = new Date(NOW - CUSTOMER_CARE_WINDOW_MS).toISOString();
    const outside = new Date(NOW - CUSTOMER_CARE_WINDOW_MS - 1).toISOString();
    expect(isInsideCustomerWindow(inside, NOW)).toBe(true);
    expect(deliveryChannel(inside, NOW)).toBe("text");
    expect(isInsideCustomerWindow(edge, NOW)).toBe(false);
    expect(isInsideCustomerWindow(outside, NOW)).toBe(false);
    expect(deliveryChannel(edge, NOW)).toBe("template");
  });

  it("ignora una fecha de entrada muy en el futuro", () => {
    const future = new Date(NOW + 5 * 60_000).toISOString();
    expect(isInsideCustomerWindow(future, NOW)).toBe(false);
  });
});

describe("plantillas de WhatsApp", () => {
  it("arma el alta en Graph con categoría UTILITY, es_MX y ejemplos", () => {
    const defs = templateDefinitions({});
    expect(defs.map((def) => def.name)).toEqual([
      "caele_aprobacion",
      "caele_cobro",
      "caele_saldado",
      "caele_invitacion",
      "caele_pago",
      "caele_recordatorio",
    ]);
    expect(templateLanguage({})).toBe("es_MX");
    for (const def of defs) {
      const payload = templateCreatePayload(def);
      expect(payload.category).toBe("UTILITY");
      expect(payload.language).toBe("es_MX");
      expect(payload.parameter_format).toBe("POSITIONAL");
      expect(payload.name).toBe(def.defaultName);
      const body = payload.components.find((component) => component.type === "BODY");
      expect(body && body.type === "BODY" ? body.text : "").toBe(def.body);
      expect(body && body.type === "BODY" ? body.example.body_text[0] : []).toEqual(def.example);
      expect(def.example).toHaveLength(placeholderCount(def.body));
      expect(def.body.startsWith("{{")).toBe(false);
      expect(def.body.endsWith("}}")).toBe(false);
    }
  });

  it("documenta los cuerpos exactos para crearlos a mano", () => {
    const doc = readFileSync(new URL("../../../docs/whatsapp-plantillas.md", import.meta.url), "utf8");
    for (const spec of TEMPLATE_SPECS) {
      expect(doc).toContain(spec.defaultName);
      expect(doc).toContain(spec.body);
      for (const sample of spec.example) expect(doc).toContain(sample);
    }
    expect(doc).toContain("Apruebo");
    expect(doc).toContain("es_MX");
  });

  it("deja el nombre y el idioma configurables", () => {
    const env = {
      WHATSAPP_TEMPLATE_LANGUAGE: "es_MX",
      WHATSAPP_TEMPLATE_APROBACION: "caele_aprobacion_v2",
      WHATSAPP_TEMPLATE_COBRO: "MAL NOMBRE",
    };
    const defs = templateDefinitions(env);
    expect(defs[0]?.name).toBe("caele_aprobacion_v2");
    expect(defs[0]?.language).toBe("es_MX");
    expect(templateName(TEMPLATE_SPECS[1], env)).toBe("caele_cobro");
    expect(templateLanguage({ WHATSAPP_TEMPLATE_LANGUAGE: "ingles" })).toBe("es_MX");
  });

  it("arma el envío de aprobación con variables y sin repetir el botón estático", () => {
    const notice = approvalNotice({
      proposerName: "Vale",
      groupName: "Viaje a Oaxaca",
      balanceLine: "Le debes $450.00 a Ana.\nSofi te debe $20.00.",
      approveUrl: "https://caele-gamma.vercel.app/app/g/g1/resolucion/s1",
    });
    expect(notice.templateName).toBe("caele_aprobacion");
    expect(notice.parameters[2]).toBe("Le debes $450.00 a Ana. Sofi te debe $20.00.");
    expect(notice.text).toContain("responde apruebo");
    expect(notice.text).toContain("https://caele-gamma.vercel.app/app/g/g1/resolucion/s1");
    const payload = templateSendPayload({ to: "525500000004", name: notice.templateName, parameters: notice.parameters });
    expect(payload).toEqual({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: "525500000004",
      type: "template",
      template: {
        name: "caele_aprobacion",
        language: { code: "es_MX" },
        components: [
          {
            type: "body",
            parameters: notice.parameters.map((text) => ({ type: "text", text })),
          },
        ],
      },
    });
    expect(JSON.stringify(payload)).not.toContain("QUICK_REPLY");
  });

  it("arma el cobro con monto, destinatario, nota CoDi y liga del QR", () => {
    const notice = chargeNotice({
      groupName: "Viaje a Oaxaca",
      amount: "$450.00",
      creditorName: "Ana Ruiz",
      note: "El cobro CoDi es por ese monto.",
      qrUrl: "https://caele-gamma.vercel.app/api/cobros/demo/qr?t=demo",
    });
    const payload = templateSendPayload({
      to: "525500000003",
      name: notice.templateName,
      language: "es_MX",
      parameters: notice.parameters,
    });
    expect(payload.template.name).toBe("caele_cobro");
    expect(payload.template.components[0]?.parameters.map((param) => param.text)).toEqual([
      "Viaje a Oaxaca",
      "$450.00",
      "Ana Ruiz",
      "El cobro CoDi es por ese monto.",
      "https://caele-gamma.vercel.app/api/cobros/demo/qr?t=demo",
    ]);
  });

  it("aplana parámetros vacíos o con saltos de línea", () => {
    expect(sanitizeTemplateParam("  \n\t  ")).toBe("-");
    expect(sanitizeTemplateParam("una\nlinea\tcon     huecos")).toBe("una linea con    huecos");
    const text = textSendPayload("525500000001", "hola");
    expect(text.type).toBe("text");
    expect(text.text.body).toBe("hola");
  });

  it("explica el 131047 como re-engagement", () => {
    const parsed = parseGraphError(
      400,
      JSON.stringify({
        error: {
          message: "Re-engagement message",
          code: 131047,
          error_data: { details: "More than 24 hours have passed." },
        },
      }),
    );
    expect(parsed.code).toBe(131047);
    expect(parsed.error).toContain("131047");
    expect(parsed.error).toContain("Re-engagement message");
  });
});
