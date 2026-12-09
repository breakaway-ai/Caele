import { ImageResponse } from "next/og";

export const alt = "Cáele — Cuentas claras, amistades largas";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#fbfaf4",
          padding: "72px",
        }}
      >
        <div style={{ display: "flex", gap: 16 }}>
          <div style={{ width: 36, height: 36, borderRadius: 12, background: "#007247" }} />
          <div style={{ width: 36, height: 36, borderRadius: 12, background: "#ed9e2f" }} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 76, color: "#0d2d25", letterSpacing: -2, lineHeight: 1 }}>Cuentas claras,</div>
          <div style={{ fontSize: 76, color: "#007247", letterSpacing: -2, lineHeight: 1 }}>amistades largas.</div>
        </div>
        <div style={{ fontSize: 28, color: "#56685e" }}>Cáele · gastos compartidos que se saldan con CoDi</div>
      </div>
    ),
    { ...size },
  );
}
