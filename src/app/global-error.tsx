"use client";

/** Last resort: replaces a crashed root layout, so it can rely on no styles or components of the app. */
export default function GlobalError() {
  return (
    <html lang="mn">
      <body
        style={{
          margin: 0,
          minHeight: "100svh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "1rem",
          padding: "1.5rem",
          textAlign: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#fff",
          color: "#141413",
        }}
      >
        <title>Алдаа гарлаа | Razor Decor</title>
        <h1 style={{ fontSize: "1.5rem", margin: 0 }}>Сайт түр ажиллахгүй байна</h1>
        <p style={{ maxWidth: "28rem", margin: 0, color: "#666" }}>Уучлаарай. Хуудсаа дахин ачаалж үзнэ үү.</p>
        <button
          onClick={() => window.location.reload()}
          style={{ minHeight: 44, padding: "0 1.4rem", border: "1.5px solid #141413", borderRadius: 4, background: "transparent", color: "inherit", font: "inherit", cursor: "pointer" }}
        >
          Дахин ачаалах
        </button>
      </body>
    </html>
  );
}
