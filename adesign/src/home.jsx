(function(){
const { useState, useEffect } = React;

function useViewportWidth(){
  const [w, setW] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth : 1280
  );
  useEffect(() => {
    const onResize = () => setW(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return w;
}

function HomeScreen({ onEnterGame }){
  const [toast, setToast] = useState(false);
  const vw = useViewportWidth();
  const narrow = vw < 880;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(false), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const onCognitiveClick = () => setToast(true);

  return (
    <div style={{
      height: "100vh", width: "100vw",
      background: "var(--bg)", color: "var(--ink)",
      display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      padding: "40px 24px", overflow: "auto",
    }}>
      <h1 style={{
        fontFamily: "'Fraunces', serif",
        fontSize: "clamp(28px, 3.6vw, 44px)",
        fontWeight: 500, letterSpacing: "-0.02em",
        textAlign: "center", lineHeight: 1.15,
        margin: "0 0 40px", maxWidth: 960, color: "var(--ink)",
      }}>
        Bienvenido{" "}
        <span style={{ fontStyle: "italic", color: "var(--ink-soft)" }}>
          a tu entrenamiento de
        </span>{" "}
        lógica
      </h1>

      <div style={{
        width: "100%",
        maxWidth: narrow ? 520 : "min(96vw, 1040px)",
        background: "var(--panel)",
        border: "1px solid var(--line)",
        borderRadius: 22,
        padding: narrow ? "24px 22px" : "28px 32px",
        boxShadow:
          "0 2px 4px rgba(59,50,40,.06), 0 8px 24px -8px rgba(59,50,40,.10)",
        display: "grid",
        gridTemplateColumns: narrow ? "1fr" : "1fr auto 1fr",
        gap: narrow ? 22 : 28,
        alignItems: "stretch",
      }}>
        <SectionCard
          title="Resolución con bloques"
          subtitle="Desafíos de programación en cuadrícula"
          imageSrc="imagen1.png"
          imageAlt="Vista previa del juego de bloques en cuadrícula"
          actionLabel="▶  Jugar 10 niveles"
          actionBg="var(--orange)"
          actionColor="#6A3B18"
          onClick={onEnterGame}
        />

        <div aria-hidden="true" style={{
          width: narrow ? "auto" : 0,
          height: narrow ? 0 : "auto",
          borderLeft: narrow ? "none" : "1px dashed var(--line-2)",
          borderTop: narrow ? "1px dashed var(--line-2)" : "none",
          alignSelf: "stretch",
        }} />

        <SectionCard
          title="Entrenamiento cognitivo"
          subtitle="Patrones, pictogramas y lógica visual"
          imageSrc="imagen2.png"
          imageAlt="Vista previa de ejercicios de entrenamiento cognitivo"
          actionLabel="Entrenar habilidades"
          actionBg="var(--yellow)"
          actionColor="#6A5218"
          onClick={onCognitiveClick}
          soon
        />
      </div>

      <div style={{
        marginTop: 28,
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 11, fontWeight: 600, letterSpacing: ".08em",
        textTransform: "uppercase", color: "var(--ink-mute)",
      }}>
        Lógica · bienvenida
      </div>

      {toast && (
        <div style={{
          position: "fixed", bottom: 28, left: "50%",
          transform: "translateX(-50%)",
          background: "var(--ink)", color: "var(--panel)",
          padding: "10px 18px", borderRadius: 10,
          fontSize: 13.5, fontWeight: 500,
          boxShadow: "0 6px 20px -6px rgba(59,50,40,.35)",
          zIndex: 100,
        }}>
          Próximamente · esta sección aún no está disponible
        </div>
      )}
    </div>
  );
}

function SectionCard({
  title, subtitle, imageSrc, imageAlt,
  actionLabel, actionBg, actionColor, onClick, soon,
}){
  return (
    <div style={{
      display: "flex", flexDirection: "column", gap: 18,
      padding: "4px 4px",
    }}>
      <div>
        <div style={{
          fontFamily: "'Fraunces', serif",
          fontSize: 24, fontWeight: 500, letterSpacing: "-0.02em",
          color: "var(--ink)",
        }}>{title}</div>
        <div style={{
          color: "var(--ink-soft)", fontSize: 13.5, marginTop: 4,
        }}>{subtitle}</div>
      </div>

      <div
        style={{
          width: "100%",
          maxWidth: 320,
          aspectRatio: "1 / 1",
          margin: "0 auto",
          background: "var(--panel-2)",
          borderRadius: 14,
          overflow: "hidden",
          border: "1px solid var(--line)",
        }}
      >
        <img
          src={imageSrc}
          alt={imageAlt}
          style={{
            width: "100%", height: "100%",
            objectFit: "cover", display: "block",
          }}
        />
      </div>

      <button
        onClick={onClick}
        style={{
          marginTop: "auto",
          height: 48, padding: "0 18px",
          borderRadius: 12,
          background: actionBg, color: actionColor,
          fontWeight: 600, fontSize: 15, letterSpacing: "-0.005em",
          display: "flex", alignItems: "center", justifyContent: "center",
          gap: 10,
          boxShadow: "0 1px 0 rgba(59,50,40,.06), 0 4px 12px -6px rgba(59,50,40,.18)",
          position: "relative",
        }}
      >
        {actionLabel}
        {soon && (
          <span style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 10, fontWeight: 600,
            letterSpacing: ".08em", textTransform: "uppercase",
            background: "rgba(59,50,40,.12)",
            color: actionColor,
            padding: "2px 6px", borderRadius: 6,
          }}>Pronto</span>
        )}
      </button>
    </div>
  );
}

window.HomeScreen = HomeScreen;
})();
