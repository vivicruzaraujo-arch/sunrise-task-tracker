import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

/**
 * Página de livro: quando pageKey muda, a página antiga fica por cima e a borda
 * dela levanta e dobra (com o verso do papel e sombra), revelando a nova por baixo.
 * Deslizar o dedo para os lados também vira a página.
 */

const DURATION = 1350; // ms

type Pt = [number, number];
type Turn = { id: number; node: ReactNode; dir: "next" | "prev" };

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Recorta um polígono pelo semiplano do lado "keepLeft" da reta A→B. */
function clipHalf(poly: Pt[], A: Pt, B: Pt, keepLeft: boolean): Pt[] {
  const side = (p: Pt) => {
    const v = (B[0] - A[0]) * (p[1] - A[1]) - (B[1] - A[1]) * (p[0] - A[0]);
    return keepLeft ? v >= 0 : v <= 0;
  };
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const P = poly[i];
    const Q = poly[(i + 1) % poly.length];
    const inP = side(P);
    const inQ = side(Q);
    if (inP) out.push(P);
    if (inP !== inQ) {
      const d1 = (B[0] - A[0]) * (P[1] - A[1]) - (B[1] - A[1]) * (P[0] - A[0]);
      const d2 = (B[0] - A[0]) * (Q[1] - A[1]) - (B[1] - A[1]) * (Q[0] - A[0]);
      const t = d1 / (d1 - d2);
      out.push([P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])]);
    }
  }
  return out;
}

function reflect(p: Pt, A: Pt, B: Pt): Pt {
  const dx = B[0] - A[0];
  const dy = B[1] - A[1];
  const t = ((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / (dx * dx + dy * dy);
  const fx = A[0] + t * dx;
  const fy = A[1] + t * dy;
  return [2 * fx - p[0], 2 * fy - p[1]];
}

/** Calcula a geometria de um quadro da virada (em coordenadas da página). */
function frame(p: number, W: number, H: number, dir: "next" | "prev", viewH: number) {
  const e = easeInOut(p);
  const T = Math.min(W * 0.2, viewH * 0.14);
  const tilt = T * Math.sin(Math.PI * e); // o canto de baixo vai na frente
  const f = W + T - e * (W + 2 * T);
  // Linha da dobra, em coordenadas "next" (a folha sai pela direita)
  const A: Pt = [f + tilt, 0];
  const B: Pt = [f - tilt, H];
  const rect: Pt[] = [
    [0, 0],
    [W, 0],
    [W, H],
    [0, H],
  ];
  const peeled = clipHalf(rect, A, B, false); // parte que levantou (direita)
  const remaining = clipHalf(rect, A, B, true); // parte da página antiga ainda deitada
  const back = peeled.map((q) => reflect(q, A, B)); // verso do papel, dobrado por cima

  // Normal da dobra apontando para o lado da página nova
  const ux = B[0] - A[0];
  const uy = B[1] - A[1];
  const len = Math.hypot(ux, uy) || 1;
  const nx = uy / len;
  const ny = -ux / len;
  const mid: Pt = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  const width = Math.max(1, W - f); // quanto do papel já virou
  const shadow = 40 + 60 * Math.sin(Math.PI * e);

  const m = (q: Pt): Pt => (dir === "next" ? q : [W - q[0], q[1]]);
  return {
    remaining: remaining.map(m),
    back: back.map(m),
    newSide: peeled.map(m),
    // gradiente do verso: da dobra para a borda
    backFrom: m(mid),
    backTo: m([mid[0] - nx * width, mid[1] - ny * width]),
    // sombra na página nova, logo depois da dobra
    shadowFrom: m(mid),
    shadowTo: m([mid[0] + nx * shadow, mid[1] + ny * shadow]),
    shadowAlpha: 0.28 * Math.sin(Math.PI * Math.min(1, e * 1.15)),
  };
}

const toPath = (pts: Pt[]) => (pts.length ? pts.map((p) => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(",") : "0 0");
const toSvg = (pts: Pt[]) => pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");

export function BookPage({
  pageKey,
  direction,
  onNext,
  onPrev,
  children,
}: {
  pageKey: string;
  direction: "next" | "prev" | null;
  onNext?: () => void;
  onPrev?: () => void;
  children: ReactNode;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const oldRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const lastChildren = useRef<ReactNode>(children);
  const [shownKey, setShownKey] = useState(pageKey);
  const [turn, setTurn] = useState<Turn | null>(null);

  // A página mudou: guarda a antiga para virar por cima da nova.
  if (shownKey !== pageKey) {
    setShownKey(pageKey);
    const reduce =
      typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) setTurn({ id: Date.now(), node: lastChildren.current, dir: direction ?? "next" });
  }
  useEffect(() => {
    lastChildren.current = children;
  });

  useLayoutEffect(() => {
    if (!turn || !wrap.current) return;
    const box = wrap.current.getBoundingClientRect();
    const W = box.width;
    const H = box.height;
    const viewH = window.innerHeight;
    const svg = svgRef.current!;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.style.height = `${H}px`;
    const backPoly = svg.querySelector<SVGPolygonElement>("#bp-back")!;
    const shadePoly = svg.querySelector<SVGPolygonElement>("#bp-shade")!;
    const g1 = svg.querySelector<SVGLinearGradientElement>("#bp-grad-back")!;
    const g2 = svg.querySelector<SVGLinearGradientElement>("#bp-grad-shade")!;
    const stopShade = svg.querySelector<SVGStopElement>("#bp-shade-stop")!;

    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / DURATION);
      const fr = frame(p, W, H, turn.dir, viewH);
      if (oldRef.current) oldRef.current.style.clipPath = `polygon(${toPath(fr.remaining)})`;
      backPoly.setAttribute("points", toSvg(fr.back));
      shadePoly.setAttribute("points", toSvg(fr.newSide));
      g1.setAttribute("x1", String(fr.backFrom[0]));
      g1.setAttribute("y1", String(fr.backFrom[1]));
      g1.setAttribute("x2", String(fr.backTo[0]));
      g1.setAttribute("y2", String(fr.backTo[1]));
      g2.setAttribute("x1", String(fr.shadowFrom[0]));
      g2.setAttribute("y1", String(fr.shadowFrom[1]));
      g2.setAttribute("x2", String(fr.shadowTo[0]));
      g2.setAttribute("y2", String(fr.shadowTo[1]));
      stopShade.setAttribute("stop-opacity", fr.shadowAlpha.toFixed(3));
      if (p < 1) raf = requestAnimationFrame(step);
      else setTurn(null);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [turn]);

  // ----- deslizar o dedo -----
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  function onTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    start.current = { x: t.clientX, y: t.clientY, t: Date.now() };
  }
  function onTouchEnd(e: React.TouchEvent) {
    const s = start.current;
    start.current = null;
    if (!s || turn) return;
    const target = e.target as HTMLElement;
    if (target.closest("input, textarea, select, [data-no-swipe]")) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5 || Date.now() - s.t > 900) return;
    if (dx < 0) onNext?.();
    else onPrev?.();
  }

  return (
    <div ref={wrap} className="relative" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {children}
      {turn && (
        <div key={turn.id} className="absolute inset-0 z-10 pointer-events-none overflow-hidden" aria-hidden>
          {/* página antiga ainda deitada */}
          <div ref={oldRef} className="absolute inset-x-0 top-0 bg-background" style={{ clipPath: "inset(0)" }} inert>
            {turn.node}
          </div>
          {/* verso do papel dobrando + sombras */}
          <svg ref={svgRef} className="absolute left-0 top-0 w-full" preserveAspectRatio="none">
            <defs>
              <linearGradient id="bp-grad-back" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#E4D7B8" />
                <stop offset="0.06" stopColor="#F7F0DE" />
                <stop offset="0.45" stopColor="#FFFDF7" />
                <stop offset="0.85" stopColor="#F8F1E0" />
                <stop offset="1" stopColor="#EFE5CB" />
              </linearGradient>
              <linearGradient id="bp-grad-shade" gradientUnits="userSpaceOnUse">
                <stop id="bp-shade-stop" offset="0" stopColor="#2F3A27" stopOpacity="0.25" />
                <stop offset="1" stopColor="#2F3A27" stopOpacity="0" />
              </linearGradient>
              <filter id="bp-drop" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="9" floodColor="#4E6B3A" floodOpacity="0.22" />
              </filter>
            </defs>
            <polygon id="bp-shade" fill="url(#bp-grad-shade)" />
            <polygon id="bp-back" fill="url(#bp-grad-back)" filter="url(#bp-drop)" />
          </svg>
        </div>
      )}
    </div>
  );
}
