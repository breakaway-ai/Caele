/**
 * Spanish (es_MX) UTILITY templates for business-initiated WhatsApp.
 * Names and language can be overridden with env vars. The create script and
 * the sender both read this module, so the bodies stay in one place.
 *
 * Meta rejects a template whose body starts or ends with a variable, and
 * rejects parameters that contain newlines. Session text is the body with
 * the variables filled in, so mock mode, the chat log and a live session
 * message all say the same thing.
 */

export const CUSTOMER_CARE_WINDOW_MS = 24 * 60 * 60 * 1000;

const NAME_RE = /^[a-z0-9_]+$/;
const LANGUAGE_RE = /^[a-z]{2}_[A-Z]{2}$/;

export type TemplateButton = { type: "QUICK_REPLY"; text: string };

export type TemplateKey = "aprobacion" | "cobro" | "saldado" | "invitacion" | "pago" | "recordatorio";

export type TemplateSpec = {
  key: TemplateKey;
  defaultName: string;
  env: string;
  body: string;
  example: string[];
  buttons: TemplateButton[];
};

export const TEMPLATE_SPECS: readonly TemplateSpec[] = [
  {
    key: "aprobacion",
    defaultName: "caele_aprobacion",
    env: "WHATSAPP_TEMPLATE_APROBACION",
    body: "Cáele: {{1}} quiere saldar el grupo {{2}}. {{3}} Si estás de acuerdo, responde apruebo. Liga para revisar: {{4}}.",
    example: [
      "Vale",
      "Viaje a Oaxaca",
      "Le debes $450.00 a Ana.",
      "https://caele-gamma.vercel.app/app/g/demo/resolucion/demo",
    ],
    buttons: [{ type: "QUICK_REPLY", text: "Apruebo" }],
  },
  {
    key: "cobro",
    defaultName: "caele_cobro",
    env: "WHATSAPP_TEMPLATE_COBRO",
    body: "Cáele: en el grupo {{1}} le debes {{2}} a {{3}}. Te mandamos un cobro CoDi a la app de tu banco. El dinero entra a su cuenta, no a la de Cáele. {{4}} Si no te llega la notificación, abre el QR: {{5}}.",
    example: [
      "Viaje a Oaxaca",
      "$450.00",
      "Ana Ruiz",
      "El cobro CoDi es por ese monto.",
      "https://caele-gamma.vercel.app/api/cobros/demo/qr?t=demo",
    ],
    buttons: [],
  },
  {
    key: "saldado",
    defaultName: "caele_saldado",
    env: "WHATSAPP_TEMPLATE_SALDADO",
    body: "Cáele: el grupo {{1}} ya quedó en ceros. {{2}} Cuentas claras.",
    example: ["Viaje a Oaxaca", "Todos los cobros CoDi quedaron pagados."],
    buttons: [],
  },
  {
    key: "invitacion",
    defaultName: "caele_invitacion",
    env: "WHATSAPP_TEMPLATE_INVITACION",
    body: "Cáele: {{1}} te agregó al grupo {{2}}. Ahí partimos los gastos y, cuando toque saldar, te escribimos para que apruebes con apruebo. Entra aquí: {{3}}.",
    example: ["Vale Mendoza", "Viaje a Oaxaca", "https://caele-gamma.vercel.app/app/g/demo"],
    buttons: [],
  },
  {
    key: "pago",
    defaultName: "caele_pago",
    env: "WHATSAPP_TEMPLATE_PAGO",
    body: "Cáele: {{1}} ya liquidó {{2}} del grupo {{3}} por CoDi. {{4}} El abono quedó registrado.",
    example: ["Luis Ortega", "$450.00", "Viaje a Oaxaca", "Clave de rastreo 1234567890."],
    buttons: [],
  },
  {
    key: "recordatorio",
    defaultName: "caele_recordatorio",
    env: "WHATSAPP_TEMPLATE_RECORDATORIO",
    body: "Cáele: recordatorio del grupo {{1}}. {{2}} Entra a resolverlo: {{3}}.",
    example: [
      "Viaje a Oaxaca",
      "Luis te debe $450.00, pero el cobro CoDi no sale hasta que registres tu CLABE.",
      "https://caele-gamma.vercel.app/app/cuenta",
    ],
    buttons: [],
  },
];

export type ProactiveNotice = {
  templateName: string;
  parameters: string[];
  text: string;
};

export type TemplateDefinition = TemplateSpec & { name: string; language: string };

type BodyComponent = {
  type: "BODY";
  text: string;
  example: { body_text: string[][] };
};

type ButtonsComponent = {
  type: "BUTTONS";
  buttons: TemplateButton[];
};

export type TemplateCreatePayload = {
  name: string;
  language: string;
  category: "UTILITY";
  parameter_format: "POSITIONAL";
  components: Array<BodyComponent | ButtonsComponent>;
};

export type TemplateSendPayload = {
  messaging_product: "whatsapp";
  recipient_type: "individual";
  to: string;
  type: "template";
  template: {
    name: string;
    language: { code: string };
    components: Array<{
      type: "body";
      parameters: Array<{ type: "text"; text: string }>;
    }>;
  };
};

export type TextSendPayload = {
  messaging_product: "whatsapp";
  recipient_type: "individual";
  to: string;
  type: "text";
  text: { body: string };
};

/** Inside the 24h window Meta allows free-form text. Exactly 24h is already outside. */
export function isInsideCustomerWindow(lastInboundAt: string | null | undefined, now = Date.now()): boolean {
  if (!lastInboundAt) return false;
  const then = Date.parse(lastInboundAt);
  if (Number.isNaN(then)) return false;
  if (then > now + 60_000) return false;
  return now - then < CUSTOMER_CARE_WINDOW_MS;
}

export function deliveryChannel(lastInboundAt: string | null | undefined, now = Date.now()): "text" | "template" {
  return isInsideCustomerWindow(lastInboundAt, now) ? "text" : "template";
}

type EnvLike = Record<string, string | undefined>;

export function templateLanguage(env: EnvLike = process.env): string {
  const override = env.WHATSAPP_TEMPLATE_LANGUAGE;
  if (override && LANGUAGE_RE.test(override)) return override;
  return "es_MX";
}

export function templateName(spec: TemplateSpec, env: EnvLike = process.env): string {
  const override = env[spec.env];
  if (override && NAME_RE.test(override)) return override;
  return spec.defaultName;
}

export function templateDefinitions(env: EnvLike = process.env): TemplateDefinition[] {
  const language = templateLanguage(env);
  return TEMPLATE_SPECS.map((spec) => ({ ...spec, name: templateName(spec, env), language }));
}

export function placeholderCount(body: string): number {
  let max = 0;
  for (const match of body.matchAll(/\{\{(\d+)\}\}/g)) max = Math.max(max, Number(match[1]));
  return max;
}

/** WhatsApp rejects empty parameters and ones with newlines, tabs or 5+ spaces. */
export function sanitizeTemplateParam(value: string): string {
  const cleaned = value.replace(/[\r\n\t]+/g, " ").replace(/ {5,}/g, "    ").trim();
  if (!cleaned) return "-";
  return cleaned.slice(0, 900);
}

export function renderTemplate(body: string, parameters: readonly string[]): string {
  return body.replace(/\{\{(\d+)\}\}/g, (_, index: string) => parameters[Number(index) - 1] ?? "");
}

export function templateCreatePayload(def: TemplateDefinition): TemplateCreatePayload {
  const components: TemplateCreatePayload["components"] = [
    {
      type: "BODY",
      text: def.body,
      example: { body_text: [def.example.map((value) => sanitizeTemplateParam(value))] },
    },
  ];
  if (def.buttons.length > 0) {
    components.push({
      type: "BUTTONS",
      buttons: def.buttons.map((button) => ({ type: "QUICK_REPLY", text: button.text })),
    });
  }
  return {
    name: def.name,
    language: def.language,
    category: "UTILITY",
    parameter_format: "POSITIONAL",
    components,
  };
}

export function templateSendPayload(input: {
  to: string;
  name: string;
  language?: string;
  parameters: readonly string[];
}): TemplateSendPayload {
  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: input.to,
    type: "template",
    template: {
      name: input.name,
      language: { code: input.language ?? templateLanguage() },
      components: [
        {
          type: "body",
          parameters: input.parameters.map((text) => ({ type: "text", text: sanitizeTemplateParam(text) })),
        },
      ],
    },
  };
}

export function textSendPayload(to: string, body: string): TextSendPayload {
  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to,
    type: "text",
    text: { body },
  };
}

export function parseGraphError(status: number, raw: string): { code: number | null; error: string } {
  let code: number | null = null;
  let message = raw.replace(/\s+/g, " ").trim().slice(0, 300);
  try {
    const body = JSON.parse(raw) as {
      error?: { code?: number; message?: string; error_data?: { details?: string } };
    };
    if (typeof body.error?.code === "number") code = body.error.code;
    const parts = [body.error?.message, body.error?.error_data?.details].filter(
      (part): part is string => typeof part === "string" && part.length > 0,
    );
    if (parts.length > 0) message = parts.join(" ");
  } catch {
    // Graph sometimes answers with HTML. Keep the sliced text.
  }
  if (!message) message = "sin detalle";
  if (code === 131047) {
    return {
      code,
      error: `131047 re-engagement: pasaron más de 24 h desde el último mensaje de esta persona. ${message}`.slice(0, 400),
    };
  }
  const prefix = code ? `${code}: ` : `HTTP ${status}: `;
  return { code, error: `${prefix}${message}`.slice(0, 400) };
}

function buildNotice(key: TemplateKey, raw: string[]): ProactiveNotice {
  const spec = TEMPLATE_SPECS.find((item) => item.key === key);
  if (!spec) throw new Error(`Plantilla desconocida: ${key}`);
  const parameters = raw.map((value) => sanitizeTemplateParam(value));
  const expected = placeholderCount(spec.body);
  if (parameters.length !== expected) {
    throw new Error(`La plantilla ${spec.defaultName} espera ${expected} variables y recibió ${parameters.length}.`);
  }
  return {
    templateName: templateName(spec),
    parameters,
    text: renderTemplate(spec.body, parameters),
  };
}

export function approvalNotice(input: {
  proposerName: string;
  groupName: string;
  balanceLine: string;
  approveUrl: string;
}): ProactiveNotice {
  return buildNotice("aprobacion", [input.proposerName, input.groupName, input.balanceLine, input.approveUrl]);
}

export function chargeNotice(input: {
  groupName: string;
  amount: string;
  creditorName: string;
  note: string;
  qrUrl: string;
}): ProactiveNotice {
  return buildNotice("cobro", [input.groupName, input.amount, input.creditorName, input.note, input.qrUrl]);
}

export function settledNotice(input: { groupName: string; detail: string }): ProactiveNotice {
  return buildNotice("saldado", [input.groupName, input.detail]);
}

export function invitationNotice(input: { inviterName: string; groupName: string; link: string }): ProactiveNotice {
  return buildNotice("invitacion", [input.inviterName, input.groupName, input.link]);
}

export function paymentNotice(input: {
  debtorName: string;
  amount: string;
  groupName: string;
  reference: string;
}): ProactiveNotice {
  return buildNotice("pago", [input.debtorName, input.amount, input.groupName, input.reference]);
}

export function reminderNotice(input: { groupName: string; detail: string; link: string }): ProactiveNotice {
  return buildNotice("recordatorio", [input.groupName, input.detail, input.link]);
}
