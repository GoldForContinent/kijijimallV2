"use client";

import { RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#F7F5F0",
          color: "#101815",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 20, fontWeight: 800, margin: "0 0 8px" }}>
            PataKaribu hit a snag
          </h1>
          <p style={{ fontSize: 14, color: "#6A736C", margin: "0 0 20px" }}>
            The page couldn&apos;t load. A quick reload usually fixes it.
          </p>
          <button
            onClick={() => reset()}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              border: "none",
              borderRadius: 999,
              padding: "12px 24px",
              fontSize: 14,
              fontWeight: 700,
              color: "#fff",
              background: "#0E8F63",
              cursor: "pointer",
            }}
          >
            <RotateCcw size={16} /> Reload app
          </button>
        </div>
      </body>
    </html>
  );
}
