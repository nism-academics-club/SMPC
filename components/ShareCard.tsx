import { ImageResponse } from "next/og";

export const shareSize = { width: 1200, height: 630 };

/** Renders a 1200x630 share card used by the opengraph-image routes. */
export function shareCard({ eyebrow, title, detail }: { eyebrow: string; title: string; detail: string }) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "linear-gradient(135deg, #0b1726 0%, #0f2236 55%, #0a5e69 100%)",
          color: "white",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 28, letterSpacing: 4, color: "#7fdbe6" }}>
          <div style={{ width: 14, height: 14, borderRadius: 7, background: "#1ea0b1" }} />
          {eyebrow.toUpperCase()}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 72, lineHeight: 1.08, fontWeight: 700, maxWidth: 1000, lineClamp: 3 }}>{title}</div>
          <div style={{ fontSize: 32, lineHeight: 1.35, color: "rgba(255,255,255,0.78)", maxWidth: 1000, lineClamp: 3 }}>{detail}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: "rgba(255,255,255,0.6)" }}>
          <span>Student Monetary Policy Committee</span>
          <span>NISM · Mumbai</span>
        </div>
      </div>
    ),
    shareSize,
  );
}
