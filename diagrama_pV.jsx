import { useState, useRef, useEffect } from "react";

const WIDTH = 560;
const HEIGHT = 400;
const PAD = { top: 40, right: 40, bottom: 60, left: 70 };

const PLOT_W = WIDTH - PAD.left - PAD.right;
const PLOT_H = HEIGHT - PAD.top - PAD.bottom;

// Axis ranges
const V_MIN = 0.5, V_MAX = 3.5;
const P_MIN = 0, P_MAX = 5;

function toX(v) { return PAD.left + ((v - V_MIN) / (V_MAX - V_MIN)) * PLOT_W; }
function toY(p) { return PAD.top + ((P_MAX - p) / (P_MAX - P_MIN)) * PLOT_H; }

// Isothermal: p = nRT/V (constant k)
function isotherm(v, k) { return k / v; }

const PATHS = [
  {
    id: "isothermal",
    label: "Isotérmico (T = cte)",
    color: "#3b82f6",
    desc: "A temperatura é constante. A pressão e o volume variam inversamente (p·V = cte). A curva é uma hipérbole no diagrama p–V.",
    k: 4.5,
    points: (k) => {
      const pts = [];
      for (let v = 1.0; v <= 3.0; v += 0.05) pts.push([v, isotherm(v, k)]);
      return pts;
    },
    Vi: 1.0, Vf: 3.0,
  },
  {
    id: "isobaric",
    label: "Isobárico (p = cte)",
    color: "#10b981",
    desc: "A pressão é constante. O trabalho é simplesmente W = p·ΔV — um retângulo no diagrama p–V.",
    points: () => [[1.0, 2.5], [3.0, 2.5]],
    Vi: 1.0, Vf: 3.0,
  },
  {
    id: "isochoric",
    label: "Isocórico (V = cte)",
    color: "#f59e0b",
    desc: "O volume é constante. O êmbolo não se move, portanto o trabalho realizado pelo gás é zero (W = 0).",
    points: () => [[2.0, 1.2], [2.0, 3.8]],
    Vi: 2.0, Vf: 2.0,
  },
  {
    id: "adiabatic",
    label: "Adiabático (Q = 0)",
    color: "#ef4444",
    desc: "Sem troca de calor com o ambiente. A curva cai mais steeply do que a isotérmica, pois a temperatura também diminui com a expansão.",
    k: 6.5,
    gamma: 1.4,
    points: (k, gamma) => {
      const pts = [];
      const p0 = 4.2, V0 = 1.0;
      const C = p0 * Math.pow(V0, gamma);
      for (let v = 1.0; v <= 3.0; v += 0.05) {
        const p = C / Math.pow(v, gamma);
        pts.push([v, p]);
      }
      return pts;
    },
    Vi: 1.0, Vf: 3.0,
  },
];

function buildPath(pts) {
  return pts.map(([v, p], i) => `${i === 0 ? "M" : "L"}${toX(v).toFixed(1)},${toY(p).toFixed(1)}`).join(" ");
}

function buildArea(pts, processId) {
  if (processId === "isochoric") return "";
  const first = pts[0], last = pts[pts.length - 1];
  const bottom = toY(0);
  return (
    buildPath(pts) +
    ` L${toX(last[0]).toFixed(1)},${bottom} L${toX(first[0]).toFixed(1)},${bottom} Z`
  );
}

export default function PVDiagram() {
  const [selected, setSelected] = useState("isothermal");
  const [hover, setHover] = useState(null);
  const [animPct, setAnimPct] = useState(0);
  const animRef = useRef(null);

  const proc = PATHS.find(p => p.id === selected);

  // Build points for selected process
  function getPoints(p) {
    if (p.id === "isothermal") return p.points(p.k);
    if (p.id === "adiabatic") return p.points(p.k, p.gamma);
    return p.points();
  }

  const pts = getPoints(proc);
  const pathD = buildPath(pts);
  const areaD = buildArea(pts, proc.id);

  // Animate on process change
  useEffect(() => {
    setAnimPct(0);
    let start = null;
    const duration = 900;
    function step(ts) {
      if (!start) start = ts;
      const t = Math.min((ts - start) / duration, 1);
      setAnimPct(t);
      if (t < 1) animRef.current = requestAnimationFrame(step);
    }
    animRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animRef.current);
  }, [selected]);

  // Dot moving along path
  const dotIdx = Math.floor(animPct * (pts.length - 1));
  const dot = pts[Math.min(dotIdx, pts.length - 1)];

  // Pi, Pf, Vi, Vf
  const pi = pts[0][1], pf = pts[pts.length - 1][1];
  const vi = pts[0][0], vf = pts[pts.length - 1][0];

  // Axis ticks
  const vTicks = [1, 1.5, 2, 2.5, 3];
  const pTicks = [1, 2, 3, 4];

  const isochoric = selected === "isochoric";

  return (
    <div style={{
      minHeight: "100vh",
      background: "#0f172a",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: "2rem",
      fontFamily: "'Georgia', serif",
      color: "#e2e8f0"
    }}>
      <h1 style={{ fontSize: "1.5rem", letterSpacing: "0.08em", marginBottom: "0.3rem", color: "#f8fafc", fontWeight: 700 }}>
        Diagrama <em>p</em>–<em>V</em>
      </h1>
      <p style={{ color: "#94a3b8", fontSize: "0.9rem", marginBottom: "1.5rem", textAlign: "center" }}>
        Trabalho realizado pelo gás = área sob a curva
      </p>

      {/* Process selector */}
      <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", justifyContent: "center", marginBottom: "1.5rem" }}>
        {PATHS.map(p => (
          <button
            key={p.id}
            onClick={() => setSelected(p.id)}
            style={{
              padding: "0.4rem 1rem",
              borderRadius: "999px",
              border: `2px solid ${p.color}`,
              background: selected === p.id ? p.color : "transparent",
              color: selected === p.id ? "#fff" : p.color,
              cursor: "pointer",
              fontFamily: "inherit",
              fontSize: "0.82rem",
              fontWeight: 600,
              transition: "all 0.2s",
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* SVG Diagram */}
      <svg width={WIDTH} height={HEIGHT} style={{ display: "block", background: "#1e293b", borderRadius: "1rem", boxShadow: "0 8px 40px #0008" }}>
        {/* Defs */}
        <defs>
          <clipPath id="plot-clip">
            <rect x={PAD.left} y={PAD.top} width={PLOT_W} height={PLOT_H} />
          </clipPath>
          <marker id="arrowX" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6" fill="none" stroke="#64748b" strokeWidth="1.2" />
          </marker>
          <marker id="arrowY" markerWidth="8" markerHeight="8" refX="3" refY="6" orient="auto">
            <path d="M0,6 L3,0 L6,6" fill="none" stroke="#64748b" strokeWidth="1.2" />
          </marker>
        </defs>

        {/* Grid */}
        {vTicks.map(v => (
          <line key={v} x1={toX(v)} y1={PAD.top} x2={toX(v)} y2={PAD.top + PLOT_H}
            stroke="#334155" strokeWidth="1" strokeDasharray="4,4" />
        ))}
        {pTicks.map(p => (
          <line key={p} x1={PAD.left} y1={toY(p)} x2={PAD.left + PLOT_W} y2={toY(p)}
            stroke="#334155" strokeWidth="1" strokeDasharray="4,4" />
        ))}

        {/* Shaded area (work) */}
        {!isochoric && (
          <path d={areaD} fill={proc.color} fillOpacity={0.15} clipPath="url(#plot-clip)" />
        )}

        {/* Curve */}
        <path d={pathD} fill="none" stroke={proc.color} strokeWidth="3" strokeLinecap="round" clipPath="url(#plot-clip)"
          style={{ filter: `drop-shadow(0 0 6px ${proc.color}88)` }} />

        {/* Axes */}
        <line x1={PAD.left} y1={PAD.top + PLOT_H} x2={PAD.left + PLOT_W + 20} y2={PAD.top + PLOT_H}
          stroke="#64748b" strokeWidth="1.5" markerEnd="url(#arrowX)" />
        <line x1={PAD.left} y1={PAD.top + PLOT_H} x2={PAD.left} y2={PAD.top - 20}
          stroke="#64748b" strokeWidth="1.5" markerEnd="url(#arrowY)" />

        {/* Axis labels */}
        <text x={PAD.left + PLOT_W + 24} y={PAD.top + PLOT_H + 5} fill="#94a3b8" fontSize="15" fontStyle="italic">V</text>
        <text x={PAD.left - 10} y={PAD.top - 24} fill="#94a3b8" fontSize="15" fontStyle="italic">p</text>

        {/* V axis ticks + labels */}
        {vTicks.map(v => (
          <g key={v}>
            <line x1={toX(v)} y1={PAD.top + PLOT_H} x2={toX(v)} y2={PAD.top + PLOT_H + 5} stroke="#64748b" strokeWidth="1" />
            <text x={toX(v)} y={PAD.top + PLOT_H + 18} fill="#64748b" fontSize="11" textAnchor="middle">{v}</text>
          </g>
        ))}
        {/* P axis ticks + labels */}
        {pTicks.map(p => (
          <g key={p}>
            <line x1={PAD.left - 5} y1={toY(p)} x2={PAD.left} y2={toY(p)} stroke="#64748b" strokeWidth="1" />
            <text x={PAD.left - 12} y={toY(p) + 4} fill="#64748b" fontSize="11" textAnchor="end">{p}</text>
          </g>
        ))}

        {/* Vi, Vf dashed verticals */}
        {!isochoric && (
          <>
            <line x1={toX(vi)} y1={toY(pi)} x2={toX(vi)} y2={PAD.top + PLOT_H}
              stroke={proc.color} strokeWidth="1.2" strokeDasharray="5,3" opacity="0.6" />
            <line x1={toX(vf)} y1={toY(pf)} x2={toX(vf)} y2={PAD.top + PLOT_H}
              stroke={proc.color} strokeWidth="1.2" strokeDasharray="5,3" opacity="0.6" />
            <text x={toX(vi)} y={PAD.top + PLOT_H + 34} fill={proc.color} fontSize="12" textAnchor="middle" fontStyle="italic">Vᵢ</text>
            <text x={toX(vf)} y={PAD.top + PLOT_H + 34} fill={proc.color} fontSize="12" textAnchor="middle" fontStyle="italic">Vf</text>
          </>
        )}

        {/* pi, pf dashed horizontals */}
        {!isochoric && (
          <>
            <line x1={PAD.left} y1={toY(pi)} x2={toX(vi)} y2={toY(pi)}
              stroke={proc.color} strokeWidth="1.2" strokeDasharray="5,3" opacity="0.6" />
            <line x1={PAD.left} y1={toY(pf)} x2={toX(vf)} y2={toY(pf)}
              stroke={proc.color} strokeWidth="1.2" strokeDasharray="5,3" opacity="0.6" />
            <text x={PAD.left - 12} y={toY(pi) + 4} fill={proc.color} fontSize="12" textAnchor="end" fontStyle="italic">pᵢ</text>
            <text x={PAD.left - 12} y={toY(pf) + 4} fill={proc.color} fontSize="12" textAnchor="end" fontStyle="italic">pf</text>
          </>
        )}

        {/* Work label */}
        {!isochoric && (
          <text
            x={toX((vi + vf) / 2)}
            y={toY((pi + pf) / 2) + 10}
            fill={proc.color}
            fontSize="13"
            textAnchor="middle"
            fontStyle="italic"
            opacity="0.85"
          >
            W = ∫p dV
          </text>
        )}
        {isochoric && (
          <text x={toX(2) + 16} y={toY(2.5)} fill={proc.color} fontSize="13" fontStyle="italic" opacity="0.9">W = 0</text>
        )}

        {/* Start/end dots */}
        <circle cx={toX(pts[0][0])} cy={toY(pts[0][1])} r="6" fill={proc.color} stroke="#1e293b" strokeWidth="2" />
        <circle cx={toX(pts[pts.length-1][0])} cy={toY(pts[pts.length-1][1])} r="6" fill={proc.color} stroke="#1e293b" strokeWidth="2" />

        {/* i / f labels */}
        <text x={toX(pts[0][0]) - 14} y={toY(pts[0][1]) - 10} fill="#f8fafc" fontSize="13" fontWeight="bold">i</text>
        <text x={toX(pts[pts.length-1][0]) + 8} y={toY(pts[pts.length-1][1]) - 10} fill="#f8fafc" fontSize="13" fontWeight="bold">f</text>

        {/* Animated dot */}
        {animPct < 1 && dot && (
          <circle cx={toX(dot[0])} cy={toY(dot[1])} r="5" fill="#fff" opacity="0.85"
            style={{ filter: `drop-shadow(0 0 4px ${proc.color})` }} />
        )}

        {/* Axis unit hints */}
        <text x={PAD.left + PLOT_W / 2} y={HEIGHT - 4} fill="#475569" fontSize="10" textAnchor="middle">Volume (m³)</text>
        <text x={12} y={PAD.top + PLOT_H / 2} fill="#475569" fontSize="10" textAnchor="middle"
          transform={`rotate(-90, 12, ${PAD.top + PLOT_H / 2})`}>Pressão (Pa)</text>
      </svg>

      {/* Info card */}
      <div style={{
        marginTop: "1.2rem",
        background: "#1e293b",
        border: `1px solid ${proc.color}44`,
        borderRadius: "0.75rem",
        padding: "1rem 1.4rem",
        maxWidth: WIDTH,
        width: "100%",
        boxSizing: "border-box",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.4rem" }}>
          <span style={{ width: 12, height: 12, borderRadius: "50%", background: proc.color, display: "inline-block" }} />
          <strong style={{ color: proc.color, fontSize: "0.95rem" }}>{proc.label}</strong>
        </div>
        <p style={{ color: "#cbd5e1", fontSize: "0.88rem", margin: 0, lineHeight: 1.6 }}>{proc.desc}</p>
        {!isochoric && (
          <p style={{ color: "#64748b", fontSize: "0.82rem", margin: "0.6rem 0 0", fontFamily: "monospace" }}>
            W = ∫<sub>Vᵢ</sub><sup>Vf</sup> p dV &nbsp;|&nbsp; área colorida sob a curva
          </p>
        )}
        {isochoric && (
          <p style={{ color: "#64748b", fontSize: "0.82rem", margin: "0.6rem 0 0", fontFamily: "monospace" }}>
            ΔV = 0 &nbsp;→&nbsp; W = 0 &nbsp;(nenhum trabalho realizado)
          </p>
        )}
      </div>
    </div>
  );
}
