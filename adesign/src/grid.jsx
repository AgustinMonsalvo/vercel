(function(){
const { useRef, useState, useEffect } = React;
// Grid renderer + character. Pure visual; receives current runtime state.

function Grid({ level, pos, dir, visited, status, failedAt }) {
  const { cols, rows, goal, walls, traps, start } = level;

  // Dynamic cell size — adapts to the available container, clamped to a sane range.
  const wrapRef = useRef(null);
  const [cell, setCell] = useState(72);
  useEffect(() => {
    const el = wrapRef.current;
    const parent = el && el.parentElement;
    if (!parent) return;
    const compute = () => {
      const cw = parent.clientWidth;
      const ch = parent.clientHeight;
      if (!cw || !ch) return;
      const byW = Math.floor((cw - 8) / cols);
      const byH = Math.floor((ch - 8) / rows);
      const c = Math.max(40, Math.min(96, Math.min(byW, byH)));
      if (Number.isFinite(c) && c > 0) setCell(c);
    };
    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(parent);
    return () => ro.disconnect();
  }, [cols, rows]);
  const W = cols * cell;
  const H = rows * cell;

  const isWall = (c, r) => walls.some(([x,y]) => x===c && y===r);
  const isTrap = (c, r) => traps.some(([x,y]) => x===c && y===r);
  const isGoal = (c, r) => goal[0]===c && goal[1]===r;
  const isStart = (c, r) => start[0]===c && start[1]===r;

  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let bg = "var(--panel)";
      let border = "1px solid var(--line)";
      if (isWall(c, r)) { bg = "var(--beige)"; border = "1px solid var(--line-2)"; }
      else if (isTrap(c, r)) { bg = "var(--rose)"; }
      else if (isGoal(c, r)) { bg = "var(--green)"; }

      cells.push(
        <div key={`${c}-${r}`} style={{
          position: "absolute",
          left: c * cell, top: r * cell,
          width: cell, height: cell,
          background: bg,
          border,
          boxSizing: "border-box",
          borderRadius: 3,
        }}>
          {isWall(c, r) && (
            <div style={{
              position: "absolute", inset: 4,
              backgroundImage: "repeating-linear-gradient(45deg, rgba(59,50,40,.14) 0 2px, transparent 2px 7px)",
              borderRadius: 2,
            }}/>
          )}
          {isTrap(c, r) && (
            <div style={{
              position: "absolute", inset: "50%", width: 6, height: 6,
              transform: "translate(-50%,-50%)", borderRadius: 99,
              background: "rgba(120,40,20,.6)",
            }}/>
          )}
          {isGoal(c, r) && (
            <div style={{
              position: "absolute", inset: cell * 0.22,
              border: "1.5px dashed rgba(50,80,30,.55)",
              borderRadius: 4,
            }}/>
          )}
          {isStart(c, r) && !isGoal(c,r) && (
            <div style={{
              position: "absolute", left: 6, top: 4,
              fontSize: 9, fontFamily: "'JetBrains Mono', monospace",
              color: "var(--ink-mute)", letterSpacing: ".04em",
            }}>INI</div>
          )}
          {visited && visited.some(([x,y]) => x===c && y===r) && !isGoal(c,r) && !isStart(c,r) && (
            <div style={{
              position: "absolute", left: "50%", top: "50%",
              width: 4, height: 4, borderRadius: 99,
              transform: "translate(-50%,-50%)",
              background: "rgba(243,168,107,.7)",
            }}/>
          )}
        </div>
      );
    }
  }

  // Character
  const rot = dir * 90; // 0=N up
  const charColor =
    status === "success" ? "#3E6B2A" :
    status === "fail"    ? "#9A3B25" :
                           "var(--ink)";

  return (
    <div ref={wrapRef} style={{
      position: "relative",
      width: W, height: H,
      background: "var(--panel-2)",
      borderRadius: 8,
      padding: 0,
      boxShadow: "inset 0 0 0 1px var(--line-2)",
    }}>
      {cells}
      {/* character */}
      <div style={{
        position: "absolute",
        left: pos[0] * cell,
        top: pos[1] * cell,
        width: cell, height: cell,
        transition: "left .28s cubic-bezier(.4,0,.2,1), top .28s cubic-bezier(.4,0,.2,1)",
        pointerEvents: "none",
      }}>
        <div style={{
          position: "absolute",
          left: "50%", top: "50%",
          width: cell * 0.56, height: cell * 0.56,
          transform: `translate(-50%,-50%) rotate(${rot}deg)`,
          transition: "transform .22s cubic-bezier(.4,0,.2,1)",
        }}>
          <svg viewBox="0 0 100 100" width="100%" height="100%">
            <polygon
              points="50,10 85,85 50,70 15,85"
              fill={status === "success" ? "#B9CEA4" : status === "fail" ? "#E8B2A0" : "#FFFBF4"}
              stroke={charColor}
              strokeWidth="6"
              strokeLinejoin="round"
            />
            <circle cx="50" cy="42" r="5" fill={charColor} />
          </svg>
        </div>
      </div>
    </div>
  );
}

window.Grid = Grid;

})();
