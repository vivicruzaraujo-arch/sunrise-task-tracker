import { useRef, type ReactNode } from "react";

/**
 * Envolve o conteúdo de uma "página". Quando pageKey muda, a página nova entra
 * girando como uma folha de livro. Deslizar o dedo para os lados vira a página.
 */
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
  const start = useRef<{ x: number; y: number; t: number } | null>(null);

  function onTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    start.current = { x: t.clientX, y: t.clientY, t: Date.now() };
  }
  function onTouchEnd(e: React.TouchEvent) {
    const s = start.current;
    start.current = null;
    if (!s) return;
    // Não vira a página se o gesto começou num campo, slider ou lista com rolagem lateral.
    const target = e.target as HTMLElement;
    if (target.closest("input, textarea, select, [data-no-swipe]")) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5 || Date.now() - s.t > 800) return;
    if (dx < 0) onNext?.();
    else onPrev?.();
  }

  return (
    <div className="book" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div key={pageKey} className={`book-page ${direction ? `turn-${direction}` : ""}`}>
        {children}
      </div>
    </div>
  );
}
