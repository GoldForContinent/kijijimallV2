import { ImageResponse } from "next/og";

export const alt = "PataKaribu · Your mtaani, one app.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          background: "#0F1613",
          color: "#FFFFFF",
          padding: 80,
        }}
      >
        <div
          style={{
            position: "absolute",
            right: -120,
            top: -140,
            width: 620,
            height: 620,
            borderRadius: 310,
            background: "#1E8A62",
            opacity: 0.35,
          }}
        />
        <div style={{ display: "flex", fontSize: 34, color: "#7FE0B0", letterSpacing: 2 }}>
          PATAKARIBU
        </div>
        <div style={{ display: "flex", marginTop: 18, fontSize: 104, fontWeight: 800, lineHeight: 1.05 }}>
          Your mtaani,
        </div>
        <div style={{ display: "flex", fontSize: 104, fontWeight: 800, lineHeight: 1.05 }}>
          one app.
        </div>
        <div style={{ display: "flex", marginTop: 34, fontSize: 30, color: "#B7C7BE" }}>
          patakaribu.co.ke
        </div>
      </div>
    ),
    size,
  );
}
