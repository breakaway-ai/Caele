import { describe, expect, it } from "vitest";
import { classifyUtterance } from "@/lib/domain/parse-expense";
import { parseInbound } from "./inbound";

const sofi = {
  contacts: [{ profile: { name: "Sofi Beltrán" }, wa_id: "5215500000004" }],
};

describe("respuestas de plantilla", () => {
  it("trata el botón Apruebo como si la persona hubiera escrito apruebo", () => {
    const [message] = parseInbound({
      entry: [
        {
          changes: [
            {
              value: {
                ...sofi,
                messages: [
                  {
                    from: "5215500000004",
                    id: "wamid.button",
                    type: "button",
                    button: { payload: "Apruebo", text: "Apruebo" },
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    expect(message?.phone10).toBe("5500000004");
    expect(message?.text).toBe("Apruebo");
    expect(classifyUtterance(message?.text ?? "")).toEqual({ type: "approve" });
  });

  it("acepta el payload si el botón no trae texto, y la respuesta interactiva", () => {
    const payloadOnly = parseInbound({
      entry: [
        {
          changes: [
            {
              value: {
                messages: [{ from: "5215500000004", id: "wamid.payload", type: "button", button: { payload: "apruebo" } }],
              },
            },
          ],
        },
      ],
    });
    expect(classifyUtterance(payloadOnly[0]?.text ?? "")).toEqual({ type: "approve" });

    const interactive = parseInbound({
      entry: [
        {
          changes: [
            {
              value: {
                messages: [
                  {
                    from: "5215500000004",
                    id: "wamid.interactive",
                    type: "interactive",
                    interactive: { type: "button_reply", button_reply: { id: "apruebo", title: "Apruebo" } },
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    expect(interactive[0]?.text).toBe("Apruebo");
    expect(classifyUtterance(interactive[0]?.text ?? "")).toEqual({ type: "approve" });
  });
});
