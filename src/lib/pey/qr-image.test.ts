import { describe, expect, it } from "vitest";
import { renderCodiQr } from "./qr-image";

const payload = '{"TYP":20,"v":{"DEV":"29442719514356328159/0"},"ic":{"IDC":"35f8361d2b","SER":996909821},"CRY":"abc"}';

describe("renderCodiQr", () => {
  it("draws a PNG from a CoDi payload", async () => {
    const png = await renderCodiQr(payload);
    expect(png?.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(png && png.length).toBeGreaterThan(500);
  });

  it("ignores a placeholder that is not a code", async () => {
    expect(await renderCodiQr("{}")).toBeNull();
    expect(await renderCodiQr("")).toBeNull();
  });
});
