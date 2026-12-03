"use client";

// Último recurso si falla hasta el diseño principal: página mínima con sus propios estilos.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="es">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#f5f5f7", color: "#1d1d1f" }}>
        <title>Algo no ha ido bien</title>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
          <div style={{ maxWidth: 460 }}>
            <div style={{ fontSize: 48 }}>🛠️</div>
            <h1 style={{ fontSize: 24 }}>Algo no ha ido bien</h1>
            <p style={{ color: "#555", lineHeight: 1.5 }}>Ha sido un fallo puntual. Vuelve a intentarlo en unos segundos.</p>
            <button
              type="button"
              onClick={() => retry()}
              style={{ marginTop: 12, border: 0, borderRadius: 999, background: "#1d1d1f", color: "#fff", padding: "10px 20px", fontWeight: 700, cursor: "pointer" }}
            >
              Volver a intentarlo
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
