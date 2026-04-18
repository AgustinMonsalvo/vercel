(function(){
const { useState, useRef, useEffect } = React;
const { countTop, uid } = window.BlocksAPI;
const BlockChip = window.BlockChip;
const Grid = window.Grid;
const LEVELS = window.LEVELS;

// ---------- tree helpers (immutable) ----------
// path is an array of child indexes into the nested children arrays.
function getAt(program, path) {
  let nodes = program;
  let node = null;
  for (let i = 0; i < path.length; i++) {
    node = nodes[path[i]];
    if (!node) return null;
    nodes = node.children || [];
  }
  return node;
}

function insertAt(program, containerPath, index, node) {
  // Inserts `node` into the container at containerPath at position `index`.
  if (containerPath.length === 0) {
    const n = [...program];
    n.splice(Math.max(0, Math.min(index, n.length)), 0, node);
    return n;
  }
  const [h, ...rest] = containerPath;
  const n = [...program];
  n[h] = { ...n[h], children: insertAt(n[h].children || [], rest, index, node) };
  return n;
}

function removeAt(program, path) {
  if (path.length === 1) {
    const n = [...program];
    const [r] = n.splice(path[0], 1);
    return [n, r];
  }
  const [h, ...rest] = path;
  const n = [...program];
  const [cn, r] = removeAt(n[h].children || [], rest);
  n[h] = { ...n[h], children: cn };
  return [n, r];
}

function updateAt(program, path, patch) {
  if (path.length === 1) {
    const n = [...program];
    n[path[0]] = { ...n[path[0]], ...patch };
    return n;
  }
  const [h, ...rest] = path;
  const n = [...program];
  n[h] = { ...n[h], children: updateAt(n[h].children || [], rest, patch) };
  return n;
}

const pathStartsWith = (p, prefix) => {
  if (p.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) if (p[i] !== prefix[i]) return false;
  return true;
};

const makeNode = (type) => {
  if (type === "repetir")  return { id: uid(), type, times: 3, children: [] };
  return { id: uid(), type };
};

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ---------- Error Boundary ----------
class ErrorBoundary extends React.Component {
  constructor(p){ super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err){ return { err }; }
  componentDidCatch(err, info){ console.error("UI error:", err, info); }
  render(){
    if (this.state.err) {
      return (
        <div style={{
          padding: 32, fontFamily: "'Inter', sans-serif", color: "var(--ink)",
          background: "var(--bg)", height: "100vh",
        }}>
          <div style={{ fontFamily: "'Fraunces', serif", fontSize: 24, marginBottom: 8 }}>
            Algo salió mal.
          </div>
          <div style={{ color: "var(--ink-soft)", fontSize: 14, marginBottom: 16 }}>
            {String(this.state.err.message || this.state.err)}
          </div>
          <button onClick={() => { localStorage.clear(); location.reload(); }}
            style={{
              padding: "10px 16px", borderRadius: 8, background: "var(--ink)",
              color: "var(--panel)", fontWeight: 600,
            }}>Reiniciar progreso</button>
        </div>
      );
    }
    return this.props.children;
  }
}

// ---------- App ----------
function App({ onBackHome }){
  // Sanitize stored level index
  const [levelIdx, setLevelIdx] = useState(() => {
    const v = Number(localStorage.getItem("lb_level") || "0");
    return Number.isFinite(v) ? Math.max(0, Math.min(LEVELS.length - 1, v)) : 0;
  });

  const level = LEVELS[levelIdx] || LEVELS[0];

  // Progress: contiguous block of completed levels (0..N-1 completed means unlock index N)
  const [completed, setCompleted] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("lb_done") || "[]");
      if (!Array.isArray(raw)) return [];
      return raw.filter((n) => Number.isFinite(n) && n >= 0 && n < LEVELS.length);
    } catch { return []; }
  });
  useEffect(() => {
    localStorage.setItem("lb_done", JSON.stringify(completed));
  }, [completed]);

  // Unlock: level 0 always unlocked; level i unlocked if i-1 completed.
  const isUnlocked = (i) => i === 0 || completed.includes(i - 1);

  // If user's current level is locked (stale storage), bounce to highest unlocked.
  useEffect(() => {
    if (!isUnlocked(levelIdx)) {
      let best = 0;
      for (let i = 0; i < LEVELS.length; i++) if (isUnlocked(i)) best = i;
      setLevelIdx(best);
    }
  }, [levelIdx, completed]);

  useEffect(() => localStorage.setItem("lb_level", String(levelIdx)), [levelIdx]);

  // programs per level
  const [programs, setPrograms] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("lb_progs_v3") || "null");
      if (Array.isArray(raw) && raw.length === LEVELS.length) return raw;
    } catch {}
    return LEVELS.map(() => []);
  });
  useEffect(() => {
    try { localStorage.setItem("lb_progs_v3", JSON.stringify(programs)); } catch {}
  }, [programs]);
  const program = programs[levelIdx] || [];
  const setProgram = (u) => {
    setPrograms((ps) => {
      const next = ps.slice();
      const curr = next[levelIdx] || [];
      next[levelIdx] = typeof u === "function" ? u(curr) : u;
      return next;
    });
  };

  // runtime
  const initialRuntime = () => ({
    pos: [...level.start], dir: level.dir,
    visited: [[...level.start]],
    status: "idle", currentBlockId: null, failedAt: null, step: 0,
  });
  const [runtime, setRuntime] = useState(initialRuntime);
  const abortRef = useRef(false);

  // Always reset runtime + stop any in-flight execution when level changes.
  useEffect(() => {
    abortRef.current = true;
    setRuntime({
      pos: [...level.start], dir: level.dir,
      visited: [[...level.start]],
      status: "idle", currentBlockId: null, failedAt: null, step: 0,
    });
  }, [levelIdx, level.start[0], level.start[1], level.dir]);

  // Safe navigation with validation
  const goToLevel = (i) => {
    if (!Number.isFinite(i)) return;
    const target = Math.max(0, Math.min(LEVELS.length - 1, i));
    if (!isUnlocked(target)) return;
    if (target === levelIdx) return;
    abortRef.current = true;
    setLevelIdx(target);
  };

  const budgetUsed = countTop(program);
  const budgetOK = level.budget == null || budgetUsed <= level.budget;

  // ---------- Drag + drop ----------
  // Drop zones are: between-block indicators AND entire container areas.
  // Each zone: data-drop="container:<path>,index:<n>".
  const [drag, setDrag] = useState(null);
  const dragRef = useRef(null);
  const [dropTarget, setDropTarget] = useState(null); // {container: number[], index: number}

  const findDropAt = (x, y) => {
    let el = document.elementFromPoint(x, y);
    if (!el) return null;
    // Prefer explicit between-block zones
    const slot = el.closest("[data-slot]");
    if (slot) {
      const cp = slot.getAttribute("data-slot-container");
      const ix = Number(slot.getAttribute("data-slot-index"));
      return { container: cp ? cp.split(",").map(Number) : [], index: ix };
    }
    const cont = el.closest("[data-container]");
    if (cont) {
      const cp = cont.getAttribute("data-container");
      const count = Number(cont.getAttribute("data-container-count") || "0");
      return { container: cp ? cp.split(",").map(Number) : [], index: count };
    }
    return null;
  };

  const beginDrag = (e, payload) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const d = { ...payload, x: e.clientX, y: e.clientY };
    dragRef.current = d;
    setDrag(d);
  };

  useEffect(() => {
    const onMove = (e) => {
      const d = dragRef.current;
      if (!d) return;
      d.x = e.clientX; d.y = e.clientY;
      setDrag({ ...d });
      setDropTarget(findDropAt(e.clientX, e.clientY));
    };
    const onUp = (e) => {
      const d = dragRef.current;
      dragRef.current = null;
      if (!d) { setDrag(null); setDropTarget(null); return; }
      const target = findDropAt(e.clientX, e.clientY);
      try {
        if (target) {
          if (d.from === "palette") {
            if (level.allowed.includes(d.type)) {
              setProgram((p) => insertAt(p, target.container, target.index, makeNode(d.type)));
            }
          } else if (d.from === "program") {
            // Don't drop node into itself or its descendants.
            if (pathStartsWith(target.container, d.path)) {
              // no-op
            } else {
              setProgram((p) => {
                const [after, removed] = removeAt(p, d.path);
                if (!removed) return p;
                // Adjust target container + index if its path overlaps the removal.
                const parent = d.path.slice(0, -1);
                const removedIdx = d.path[d.path.length - 1];
                let cont = target.container.slice();
                let idx = target.index;
                // If target container equals parent of removed, shift index down if needed.
                if (cont.length === parent.length && cont.every((v, i) => v === parent[i])) {
                  if (idx > removedIdx) idx -= 1;
                } else if (cont.length > parent.length) {
                  // If container path passes through the removed node's parent at the same depth,
                  // shift the index at that depth.
                  const sameParent = parent.every((v, i) => cont[i] === v);
                  if (sameParent && cont[parent.length] > removedIdx) {
                    cont[parent.length] -= 1;
                  }
                }
                return insertAt(after, cont, idx, removed);
              });
            }
          }
        } else if (d.from === "program") {
          // dropped outside → delete
          setProgram((p) => {
            const [after] = removeAt(p, d.path);
            return after;
          });
        }
      } catch (err) {
        console.error("drop error", err);
      }
      setDrag(null);
      setDropTarget(null);
    };
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [level.allowed]);

  const addByClick = (type) => {
    if (!level.allowed.includes(type)) return;
    setProgram((p) => [...p, makeNode(type)]);
  };

  // ---------- Execution ----------
  const runProgram = async () => {
    if (runtime.status === "running") return;
    if (!budgetOK || program.length === 0) return;
    abortRef.current = false;

    let pos = [...level.start], dir = level.dir;
    const visited = [[...pos]];
    let stepIdx = 0;
    let reachedGoal = false;

    setRuntime({ pos, dir, visited, status: "running", currentBlockId: null, failedAt: null, step: 0 });

    const inBounds = (c, r) => c>=0 && r>=0 && c<level.cols && r<level.rows;
    const isWall = (c, r) => (level.walls || []).some(([x,y]) => x===c && y===r);
    const isTrap = (c, r) => (level.traps || []).some(([x,y]) => x===c && y===r);
    const frontFree = () => {
      const delta = [[0,-1],[1,0],[0,1],[-1,0]][dir];
      const n = [pos[0]+delta[0], pos[1]+delta[1]];
      return inBounds(n[0], n[1]) && !isWall(n[0], n[1]);
    };

    const fail = (reason, blockId) => {
      setRuntime({
        pos, dir, visited: [...visited], status: "fail",
        currentBlockId: blockId,
        failedAt: { step: stepIdx, reason, blockId }, step: stepIdx,
      });
    };

    const exec = async (nodes) => {
      for (const n of nodes) {
        if (abortRef.current) return false;
        if (reachedGoal) return true;
        stepIdx++;
        setRuntime((r) => ({ ...r, currentBlockId: n.id, step: stepIdx }));
        await sleep(260);
        if (abortRef.current) return false;

        try {
          if (n.type === "izquierda") {
            dir = (dir + 3) % 4;
          } else if (n.type === "derecha") {
            dir = (dir + 1) % 4;
          } else if (n.type === "avanzar") {
            const delta = [[0,-1],[1,0],[0,1],[-1,0]][dir];
            const next = [pos[0]+delta[0], pos[1]+delta[1]];
            if (!inBounds(next[0], next[1])) { fail("Te saliste de la cuadrícula.", n.id); return false; }
            if (isWall(next[0], next[1]))     { fail("Chocaste contra una pared.",   n.id); return false; }
            pos = next;
            visited.push([...pos]);
            if (isTrap(pos[0], pos[1]))       { fail("Caíste en una trampa.",        n.id); return false; }
          } else if (n.type === "repetir") {
            const t = Math.max(0, Math.min(50, Number(n.times) || 0));
            for (let i = 0; i < t; i++) {
              const ok = await exec(n.children || []);
              if (!ok) return false;
              if (abortRef.current || reachedGoal) return true;
            }
          } else if (false && n.type === "__unused__") {
            if (frontFree()) {
              const ok = await exec(n.children || []);
              if (!ok) return false;
            }
          }
        } catch (err) {
          console.error("exec error", err);
          fail("Error interno al ejecutar.", n.id);
          return false;
        }

        setRuntime((r) => ({ ...r, pos, dir, visited: [...visited], currentBlockId: n.id, step: stepIdx }));
        if (pos[0] === level.goal[0] && pos[1] === level.goal[1]) {
          reachedGoal = true;
          return true;
        }
      }
      return true;
    };

    const ok = await exec(program);
    if (abortRef.current) return;

    if (ok && reachedGoal) {
      setRuntime((r) => ({ ...r, status: "success" }));
      setCompleted((c) => c.includes(levelIdx) ? c : [...c, levelIdx].sort((a,b)=>a-b));
    } else if (ok) {
      setRuntime((r) => ({
        ...r, status: "fail",
        failedAt: { step: stepIdx, reason: "La secuencia terminó sin llegar a la meta.", blockId: null },
      }));
    }
  };

  const stopAndReset = () => {
    abortRef.current = true;
    setRuntime({
      pos: [...level.start], dir: level.dir,
      visited: [[...level.start]],
      status: "idle", currentBlockId: null, failedAt: null, step: 0,
    });
  };
  const clearProgram = () => { stopAndReset(); setProgram([]); };

  const goNext = () => {
    const target = levelIdx + 1;
    if (target >= LEVELS.length) return;
    if (!isUnlocked(target)) return;
    // reset program for current? No — keep user's solution. But reset runtime.
    goToLevel(target);
  };
  const goPrev = () => goToLevel(levelIdx - 1);

  return (
    <div style={{
      height: "100vh", width: "100vw",
      display: "grid", gridTemplateRows: "56px 1fr", overflow: "hidden",
    }}>
      <TopBar levelIdx={levelIdx} goToLevel={goToLevel} completed={completed} isUnlocked={isUnlocked} onBackHome={onBackHome} />
      <div style={{
        display: "grid",
        gridTemplateColumns: "minmax(200px, 260px) minmax(280px, 1fr) minmax(320px, 1.1fr)",
        gap: 14, padding: "12px 16px 16px", minHeight: 0,
      }}>
        <Palette level={level} beginDrag={beginDrag} addByClick={addByClick} />
        <ProgramCanvas
          program={program} setProgram={setProgram}
          beginDrag={beginDrag} drag={drag} dropTarget={dropTarget}
          runtime={runtime}
          level={level} budgetUsed={budgetUsed} budgetOK={budgetOK}
          onRun={runProgram} onReset={stopAndReset} onClear={clearProgram}
        />
        <StagePanel
          level={level} runtime={runtime}
          levelIdx={levelIdx} goNext={goNext} goPrev={goPrev}
          canPrev={levelIdx > 0}
          canNext={levelIdx < LEVELS.length - 1 && isUnlocked(levelIdx + 1)}
          onReset={stopAndReset}
        />
      </div>

      {runtime.status !== "success" && (
      <div style={{
        position: "fixed", right: 20, bottom: 16,
        display: "flex", gap: 8, zIndex: 50,
        background: "var(--panel)", padding: 6, borderRadius: 10,
        border: "1px solid var(--line)",
        boxShadow: "0 2px 4px rgba(59,50,40,.06), 0 8px 24px -8px rgba(59,50,40,.10)",
      }}>
        <button onClick={goPrev} disabled={!(levelIdx > 0)} style={{
          padding: "6px 10px", borderRadius: 7, fontSize: 12.5,
          color: levelIdx > 0 ? "var(--ink-soft)" : "var(--ink-mute)",
          opacity: levelIdx > 0 ? 1 : .35,
          cursor: levelIdx > 0 ? "pointer" : "not-allowed",
        }}>← Anterior</button>
        <button onClick={goNext}
          disabled={!(levelIdx < LEVELS.length - 1 && isUnlocked(levelIdx + 1))}
          style={{
            padding: "6px 10px", borderRadius: 7, fontSize: 12.5,
            color: (levelIdx < LEVELS.length - 1 && isUnlocked(levelIdx + 1)) ? "var(--ink-soft)" : "var(--ink-mute)",
            opacity: (levelIdx < LEVELS.length - 1 && isUnlocked(levelIdx + 1)) ? 1 : .35,
            cursor: (levelIdx < LEVELS.length - 1 && isUnlocked(levelIdx + 1)) ? "pointer" : "not-allowed",
          }}>Siguiente →</button>
      </div>
      )}

      {drag && (
        <div style={{
          position: "fixed", left: drag.x + 10, top: drag.y + 10,
          pointerEvents: "none", zIndex: 999, transform: "rotate(-1.5deg)",
        }}>
          <BlockChip type={drag.type} id="ghost" timesValue={3} ghost />
        </div>
      )}
    </div>
  );
}

// -------- TopBar --------
function TopBar({ levelIdx, goToLevel, completed, isUnlocked, onBackHome }){
  return (
    <div style={{
      display: "flex", alignItems: "center", padding: "0 20px",
      borderBottom: "1px solid var(--line)", background: "var(--panel)", gap: 14,
    }}>
      {onBackHome && (
        <button
          onClick={onBackHome}
          title="Volver al menú"
          style={{
            height: 32, padding: "0 12px 0 10px",
            display: "inline-flex", alignItems: "center", gap: 6,
            borderRadius: 8, border: "1px solid var(--line)",
            background: "var(--bg)", color: "var(--ink-soft)",
            fontSize: 13, fontWeight: 500,
            fontFamily: "'Inter', sans-serif",
          }}
        >
          <span style={{ fontSize: 15, lineHeight: 1 }}>←</span>
          Menú
        </button>
      )}
      <div style={{
        fontFamily: "'Fraunces', serif", fontSize: 19, fontWeight: 500,
        letterSpacing: "-0.02em", color: "var(--ink)",
        marginLeft: 6,
      }}>
        Lógica <span style={{ color: "var(--ink-mute)", fontStyle: "italic" }}>· bloques en cuadrícula</span>
      </div>
      <div style={{
        display: "flex", gap: 4, marginLeft: "auto",
        background: "var(--bg)", padding: 4, borderRadius: 10, border: "1px solid var(--line)",
      }}>
        {LEVELS.map((L, i) => {
          const isCur = i === levelIdx;
          const isDone = completed.includes(i);
          const unlocked = isUnlocked(i);
          return (
            <button key={i}
              onClick={() => { if (unlocked) goToLevel(i); }}
              title={unlocked ? `Nivel ${L.n} · ${L.title}` : `Nivel ${L.n} bloqueado — completa el anterior`}
              style={{
                width: 30, height: 30, borderRadius: 7,
                fontSize: 12.5, fontWeight: 600,
                fontFamily: "'JetBrains Mono', monospace",
                background: isCur ? "var(--ink)" : (isDone ? "var(--green)" : (unlocked ? "transparent" : "transparent")),
                color: isCur ? "var(--panel)" : (isDone ? "#2E4720" : (unlocked ? "var(--ink-soft)" : "var(--ink-mute)")),
                opacity: unlocked ? 1 : .42,
                cursor: unlocked ? "pointer" : "not-allowed",
                display: "grid", placeItems: "center", transition: "all .15s ease",
                position: "relative",
              }}
            >
              {unlocked ? String(L.n).padStart(2,"0") : "🔒"}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// -------- Palette --------
function Palette({ level, beginDrag, addByClick }){
  const types = ["avanzar","izquierda","derecha","repetir"];
  return (
    <div style={{
      background: "var(--panel)", border: "1px solid var(--line)",
      borderRadius: 14, padding: 16,
      display: "flex", flexDirection: "column", gap: 14, overflow: "auto",
    }}>
      <div style={{
        fontSize: 11, fontWeight: 600, letterSpacing: ".08em",
        textTransform: "uppercase", color: "var(--ink-mute)",
        fontFamily: "'JetBrains Mono', monospace",
      }}>Bloques</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
        {types.map((t) => {
          const disabled = !level.allowed.includes(t);
          return (
            <div key={t}
              onPointerDown={(e) => { if (disabled) return; beginDrag(e, { type: t, from: "palette" }); }}
              onClick={(e) => { if (disabled) return; addByClick(t); }}
              style={{ opacity: disabled ? .28 : 1, cursor: disabled ? "not-allowed" : "grab" }}
              title={disabled ? "No disponible en este nivel" : "Arrastra o haz clic para añadir"}
            >
              <BlockChip type={t} id={`palette-${t}`} timesValue={3} />
            </div>
          );
        })}
      </div>
      <div style={{
        marginTop: "auto", padding: "12px 0 0",
        borderTop: "1px solid var(--line)",
        fontSize: 12.5, color: "var(--ink-soft)", lineHeight: 1.5,
      }}>
        <div style={{
          fontSize: 11, fontWeight: 600, letterSpacing: ".08em",
          textTransform: "uppercase", color: "var(--ink-mute)",
          fontFamily: "'JetBrains Mono', monospace", marginBottom: 6
        }}>Cómo</div>
        Arrastra o haz clic en los bloques. Dentro del programa, arrastra un bloque sobre otro para reordenarlo; fuera del área para eliminarlo.
      </div>
    </div>
  );
}

// -------- Program Canvas --------
function ProgramCanvas({
  program, setProgram, beginDrag, drag, dropTarget,
  runtime, level, budgetUsed, budgetOK, onRun, onReset, onClear,
}){
  return (
    <div style={{
      display: "grid", gridTemplateRows: "auto 1fr auto",
      background: "var(--panel)", border: "1px solid var(--line)",
      borderRadius: 14, minHeight: 0,
    }}>
      <div style={{
        display: "flex", alignItems: "center", gap: 10,
        padding: "14px 16px", borderBottom: "1px solid var(--line)",
      }}>
        <div style={{
          fontSize: 11, fontWeight: 600, letterSpacing: ".08em",
          textTransform: "uppercase", color: "var(--ink-mute)",
          fontFamily: "'JetBrains Mono', monospace",
        }}>Programa</div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}>
          {level.budget != null && (
            <div style={{
              fontSize: 12, fontFamily: "'JetBrains Mono', monospace",
              color: budgetOK ? "var(--ink-soft)" : "#9A3B25",
              padding: "4px 8px", borderRadius: 6,
              background: budgetOK ? "transparent" : "rgba(232,178,160,.35)",
            }}>{budgetUsed}/{level.budget} bloques</div>
          )}
          <button onClick={onClear} style={{
            fontSize: 12.5, fontWeight: 500, padding: "6px 10px",
            borderRadius: 7, color: "var(--ink-soft)",
          }}>Limpiar</button>
        </div>
      </div>

      <ProgramArea program={program} setProgram={setProgram}
        beginDrag={beginDrag} drag={drag} dropTarget={dropTarget}
        runtime={runtime} />

      <div style={{
        padding: "12px 16px", borderTop: "1px solid var(--line)",
        display: "flex", gap: 10, alignItems: "center",
      }}>
        <button
          onClick={runtime.status === "running" ? onReset : onRun}
          disabled={program.length === 0 || !budgetOK}
          style={{
            flex: 1, height: 40, borderRadius: 10,
            background: runtime.status === "running" ? "var(--rose)" : "var(--ink)",
            color: runtime.status === "running" ? "#6A2A18" : "var(--panel)",
            fontWeight: 600, fontSize: 14, letterSpacing: "-0.005em",
            opacity: (program.length === 0 || !budgetOK) ? .35 : 1,
            cursor: (program.length === 0 || !budgetOK) ? "not-allowed" : "pointer",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
          }}>
          {runtime.status === "running" ? "Detener" : "▶  Ejecutar"}
        </button>
        <button onClick={onClear} style={{
          height: 40, padding: "0 14px", borderRadius: 10,
          background: "var(--panel-2)", color: "var(--ink-soft)",
          fontWeight: 500, fontSize: 13.5, border: "1px solid var(--line)",
        }}>Reiniciar</button>
      </div>
    </div>
  );
}

function ProgramArea({ program, setProgram, beginDrag, drag, dropTarget, runtime }){
  return (
    <div
      data-container=""
      data-container-count={program.length}
      style={{
        padding: 16, overflow: "auto", position: "relative", minHeight: 220,
        background: drag ? "rgba(159,198,230,.08)" : "transparent",
        transition: "background .12s ease",
      }}
    >
      {program.length === 0 ? (
        <div style={{
          display: "grid", placeItems: "center",
          height: "100%", minHeight: 180,
          color: "var(--ink-mute)", fontSize: 13.5, fontStyle: "italic",
          pointerEvents: "none",
        }}>
          Arrastra o haz clic en los bloques para empezar.
        </div>
      ) : (
        <BlockList nodes={program} containerPath={[]}
          setProgram={setProgram} beginDrag={beginDrag}
          drag={drag} dropTarget={dropTarget} runtime={runtime} />
      )}
    </div>
  );
}

// -------- BlockList --------
function BlockList({ nodes, containerPath, setProgram, beginDrag, drag, dropTarget, runtime }){
  const slotActive = (idx) =>
    drag && dropTarget &&
    dropTarget.container.length === containerPath.length &&
    dropTarget.container.every((v, i) => v === containerPath[i]) &&
    dropTarget.index === idx;

  const elements = [];
  for (let i = 0; i <= nodes.length; i++) {
    elements.push(
      <DropSlot key={`s-${i}`} containerPath={containerPath} index={i}
        active={slotActive(i)} visible={!!drag} />
    );
    if (i < nodes.length) {
      const n = nodes[i];
      const nodePath = [...containerPath, i];
      const isDraggingThis = drag && drag.from === "program" &&
        drag.path && drag.path.length === nodePath.length &&
        drag.path.every((v, j) => v === nodePath[j]);
      if (n.type === "repetir") {
        elements.push(
          <ContainerBlock key={n.id} node={n} path={nodePath}
            setProgram={setProgram} beginDrag={beginDrag}
            drag={drag} dropTarget={dropTarget} runtime={runtime}
            faded={isDraggingThis}
          />
        );
      } else {
        elements.push(
          <div key={n.id}
            onPointerDown={(e) => beginDrag(e, { type: n.type, from: "program", path: nodePath })}
            style={{ opacity: isDraggingThis ? .35 : 1 }}
          >
            <BlockChip type={n.type} id={n.id} inProgram
              onRemove={() => setProgram((p) => removeAt(p, nodePath)[0])}
              highlight={runtime.currentBlockId === n.id} />
          </div>
        );
      }
    }
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
      {elements}
    </div>
  );
}

function DropSlot({ containerPath, index, active, visible }){
  return (
    <div
      data-slot="1"
      data-slot-container={containerPath.join(",")}
      data-slot-index={index}
      style={{
        alignSelf: "stretch",
        height: active ? 14 : (visible ? 8 : 4),
        margin: "2px 0",
        borderRadius: 6,
        background: active ? "rgba(159,198,230,.85)" : "transparent",
        border: active ? "1px dashed rgba(79,120,150,.7)" : "1px dashed transparent",
        transition: "height .12s ease, background .12s ease",
        pointerEvents: visible ? "auto" : "none",
      }}
    />
  );
}

function ContainerBlock({ node, path, setProgram, beginDrag, drag, dropTarget, runtime, faded }){
  const bg = node.type === "repetir" ? "var(--blue-soft)" : "rgba(217,233,245,.55)";
  const borderC = node.type === "repetir" ? "rgba(79, 120, 150, .28)" : "rgba(79, 120, 150, .2)";
  const hoverInner =
    drag && dropTarget &&
    dropTarget.container.length === path.length &&
    dropTarget.container.every((v, i) => v === path[i]);
  return (
    <div style={{
      display: "flex", flexDirection: "column",
      background: bg, border: `1px solid ${borderC}`,
      borderRadius: 12, padding: 8,
      marginBottom: 2,
      minWidth: 200,
      opacity: faded ? .4 : 1,
      boxShadow: hoverInner ? "0 0 0 2px rgba(79,120,150,.4)" : "inset 0 -2px 0 rgba(59,50,40,.04)",
    }}>
      <div
        onPointerDown={(e) => beginDrag(e, { type: node.type, from: "program", path })}
        style={{ display: "inline-flex" }}
      >
        <BlockChip
          type={node.type} id={node.id} inProgram
          onRemove={() => setProgram((p) => removeAt(p, path)[0])}
          timesValue={node.times}
          onTimesChange={node.type === "repetir"
            ? ((v) => setProgram((p) => updateAt(p, path, { times: Math.max(1, Math.min(20, Number(v)||1)) })))
            : null}
          highlight={runtime.currentBlockId === node.id}
        />
      </div>
      <div
        data-container={path.join(",")}
        data-container-count={(node.children || []).length}
        style={{
          background: "rgba(255,255,255,.55)",
          borderRadius: 8, padding: 6, marginTop: 6,
          minHeight: 44,
        }}
      >
        {(!node.children || node.children.length === 0) ? (
          <div style={{
            color: "var(--ink-mute)", fontSize: 12, fontStyle: "italic",
            padding: "6px 4px",
          }}>
            Arrastra bloques aquí adentro.
          </div>
        ) : (
          <BlockList nodes={node.children} containerPath={path}
            setProgram={setProgram} beginDrag={beginDrag}
            drag={drag} dropTarget={dropTarget} runtime={runtime} />
        )}
      </div>
    </div>
  );
}

// -------- Stage panel --------
function StagePanel({ level, runtime, levelIdx, goNext, goPrev, canPrev, canNext, onReset }){
  return (
    <div style={{
      background: "var(--panel)", border: "1px solid var(--line)",
      borderRadius: 14, padding: 16,
      display: "grid", gridTemplateRows: "auto 1fr auto", gap: 14,
      minHeight: 0, overflow: "auto",
    }}>
      <div>
        <div style={{
          display: "flex", alignItems: "baseline", gap: 8,
          color: "var(--ink-mute)",
          fontSize: 11, fontWeight: 600, letterSpacing: ".08em",
          textTransform: "uppercase",
          fontFamily: "'JetBrains Mono', monospace",
        }}>
          Nivel {String(level.n).padStart(2,"0")} / {LEVELS.length}
        </div>
        <div style={{
          fontFamily: "'Fraunces', serif",
          fontSize: 22, fontWeight: 500, letterSpacing: "-0.02em",
          marginTop: 2,
        }}>{level.title}</div>
        <div style={{
          color: "var(--ink-soft)", fontSize: 13.5, marginTop: 4, lineHeight: 1.45,
          maxWidth: 420,
        }}>{level.brief}</div>
      </div>
      <div style={{ display: "grid", placeItems: "center", minHeight: 0 }}>
        <Grid level={level} pos={runtime.pos} dir={runtime.dir}
          visited={runtime.visited} status={runtime.status} />
      </div>
      <Feedback runtime={runtime} level={level}
        onPrev={goPrev} onNext={goNext} onReset={onReset}
        canPrev={canPrev} canNext={canNext} />
    </div>
  );
}

function Feedback({ runtime, level, onPrev, onNext, onReset, canPrev, canNext }){
  if (runtime.status === "success") {
    return (
      <div style={{
        background: "var(--green)", borderRadius: 10, padding: "12px 14px",
        display: "flex", alignItems: "center", gap: 12,
      }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: "#2E4720" }}>Llegaste a la meta.</div>
          <div style={{ fontSize: 12.5, color: "#3E6B2A", marginTop: 2 }}>
            {runtime.step} pasos · nivel {level.n} resuelto.
          </div>
        </div>
        {canNext ? (
          <button onClick={onNext} style={{
            background: "var(--ink)", color: "var(--panel)",
            padding: "8px 14px", borderRadius: 8, fontWeight: 600, fontSize: 13,
          }}>Siguiente nivel →</button>
        ) : (
          <div style={{ color: "#2E4720", fontWeight: 600, fontSize: 13 }}>
            {level.n === LEVELS.length ? "Completaste todos los niveles." : "Siguiente bloqueado."}
          </div>
        )}
      </div>
    );
  }
  if (runtime.status === "fail") {
    return (
      <div style={{
        background: "rgba(232,178,160,.4)",
        border: "1px solid rgba(154,59,37,.25)",
        borderRadius: 10, padding: "12px 14px",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600, fontSize: 14, color: "#7A2A15" }}>
              Falló en el paso {runtime.failedAt?.step}
            </div>
            <div style={{ fontSize: 12.5, color: "#8A3A25", marginTop: 2 }}>
              {runtime.failedAt?.reason}
            </div>
          </div>
          <button onClick={onReset} style={{
            background: "var(--panel)", color: "var(--ink)",
            padding: "8px 14px", borderRadius: 8, fontWeight: 600, fontSize: 13,
            border: "1px solid var(--line)",
          }}>Reintentar</button>
        </div>
      </div>
    );
  }
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 10,
      color: "var(--ink-mute)", fontSize: 12.5, minHeight: 32,
    }}>
      {level.hint && (
        <div style={{ fontStyle: "italic", flex: 1 }}>
          <span style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontStyle: "normal", fontSize: 10.5, fontWeight: 600,
            letterSpacing: ".08em", color: "var(--ink-mute)", marginRight: 8,
          }}>PISTA</span>
          {level.hint}
        </div>
      )}
    </div>
  );
}

window.LogicaBloques = { App, ErrorBoundary };
})();
