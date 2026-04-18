(function(){
// Paleta + render + serialización.
// Tipos: 'avanzar', 'izquierda', 'derecha', 'repetir', 'si_libre'.

const { useState, useRef, useEffect } = React;

const uid = () => Math.random().toString(36).slice(2, 9);

const blockDef = {
  avanzar:    { label: "avanzar",           glyph: "▲", color: "var(--orange)",      ink: "#6A3A10" },
  izquierda:  { label: "girar izquierda",   glyph: "↺", color: "var(--yellow)",      ink: "#6A5210" },
  derecha:    { label: "girar derecha",     glyph: "↻", color: "var(--beige)",       ink: "#5A4620" },
  repetir:    { label: "repetir",           glyph: "⟳", color: "var(--blue)",        ink: "#25455C" },
};

// Aplanar programa en acciones atómicas. Evalúa condicionales en runtime.
// Devuelve una función stepper: next(state) -> { action, done } o un plan estático.
// Aquí usamos interpretación directa del árbol durante la ejecución para soportar 'si_libre'.
function makeInterpreter(program, helpers) {
  // Devuelve un iterador que produce pasos { kind, blockId } al ejecutar.
  // 'si_libre' ejecuta sus hijos solo si, en el momento de llegar a él, la casilla al frente está libre.
  const steps = [];
  const maxSteps = 500;

  const walk = (nodes) => {
    for (const n of nodes) {
      if (steps.length > maxSteps) return;
      if (n.type === "repetir") {
        const times = Math.max(0, Math.min(50, Number(n.times) || 0));
        for (let i = 0; i < times; i++) walk(n.children);
      } else if (n.type === "si_libre") {
        steps.push({ kind: "si_libre_begin", blockId: n.id, children: n.children });
      } else {
        steps.push({ kind: n.type, blockId: n.id });
      }
    }
  };
  walk(program);
  return steps;
}

const countTop = (program) => program.length;

window.BlocksAPI = { blockDef, makeInterpreter, countTop, uid };

// ---------- Píldora de bloque ----------
const baseStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  height: 36,
  padding: "0 14px 0 12px",
  borderRadius: 10,
  fontSize: 13.5,
  fontWeight: 600,
  letterSpacing: "-0.005em",
  userSelect: "none",
  boxShadow: "0 1px 0 rgba(59,50,40,.06), inset 0 -2px 0 rgba(59,50,40,.08)",
  border: "1px solid rgba(59,50,40,.12)",
  cursor: "grab",
  whiteSpace: "nowrap",
  position: "relative",
  transition: "transform .12s ease, box-shadow .12s ease",
};
const glyphStyle = {
  fontFamily: "'JetBrains Mono', monospace",
  fontSize: 14,
  opacity: .85,
  width: 16,
  textAlign: "center",
};

function BlockChip({ type, onPointerDown, onClick, id, onRemove, inProgram, timesValue, onTimesChange, highlight, ghost }) {
  const def = blockDef[type];
  return (
    <div
      onPointerDown={onPointerDown}
      onClick={onClick}
      style={{
        ...baseStyle,
        background: def.color,
        color: def.ink,
        opacity: ghost ? .9 : 1,
        boxShadow: highlight
          ? `0 0 0 2px var(--ink), 0 2px 0 rgba(59,50,40,.12), inset 0 -2px 0 rgba(59,50,40,.08)`
          : baseStyle.boxShadow,
      }}
    >
      <span style={glyphStyle}>{def.glyph}</span>
      <span>{def.label}</span>
      {type === "repetir" && onTimesChange && (
        <>
          <span style={{ opacity: .6, marginLeft: 2, fontWeight: 500 }}>×</span>
          <input
            type="number"
            min="1"
            max="20"
            value={timesValue}
            onChange={(e) => onTimesChange(e.target.value)}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 34, height: 22,
              border: "1px solid rgba(59,50,40,.2)",
              borderRadius: 6,
              background: "rgba(255,255,255,.6)",
              textAlign: "center",
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 12, fontWeight: 600,
              color: def.ink, outline: "none", padding: 0,
            }}
          />
        </>
      )}
      {inProgram && onRemove && (
        <button
          onPointerDown={(e) => { e.stopPropagation(); }}
          onClick={(e) => { e.stopPropagation(); onRemove(); }}
          aria-label="Eliminar"
          style={{
            width: 18, height: 18, borderRadius: 99,
            background: "rgba(59,50,40,.12)", color: def.ink,
            display: "grid", placeItems: "center", marginLeft: 4,
            fontSize: 11, lineHeight: 1, padding: 0,
          }}
        >×</button>
      )}
    </div>
  );
}

window.BlockChip = BlockChip;
})();
