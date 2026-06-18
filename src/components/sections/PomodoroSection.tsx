import { useEffect, useRef, useState } from "react";
import { Timer, Play, Pause, RotateCcw, SkipForward } from "lucide-react";
import { SectionCard } from "../SectionCard";

type Phase = "focus" | "short" | "long";

const DURATIONS: Record<Phase, number> = {
  focus: 25 * 60,
  short: 5 * 60,
  long: 15 * 60,
};

const LABEL: Record<Phase, string> = {
  focus: "Foco",
  short: "Pausa curta",
  long: "Pausa longa",
};

function fmt(s: number) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function PomodoroSection() {
  const [phase, setPhase] = useState<Phase>("focus");
  const [remaining, setRemaining] = useState(DURATIONS.focus);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(0);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    intervalRef.current = window.setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          // phase done
          if (phase === "focus") {
            setCompleted((c) => {
              const next = c + 1;
              const isLong = next % 4 === 0;
              const np: Phase = isLong ? "long" : "short";
              setPhase(np);
              setRemaining(DURATIONS[np]);
              return next;
            });
          } else {
            setPhase("focus");
            setRemaining(DURATIONS.focus);
          }
          setRunning(false);
          try {
            new Audio(
              "data:audio/wav;base64,UklGRhwAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=",
            ).play().catch(() => {});
          } catch {
            // noop
          }
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [running, phase]);

  function reset() {
    setRunning(false);
    setRemaining(DURATIONS[phase]);
  }

  function skip() {
    setRunning(false);
    if (phase === "focus") {
      const next = completed + 1;
      const isLong = next % 4 === 0;
      const np: Phase = isLong ? "long" : "short";
      setCompleted(next);
      setPhase(np);
      setRemaining(DURATIONS[np]);
    } else {
      setPhase("focus");
      setRemaining(DURATIONS.focus);
    }
  }

  function setPhaseManual(p: Phase) {
    setPhase(p);
    setRemaining(DURATIONS[p]);
    setRunning(false);
  }

  const pct = 100 - (remaining / DURATIONS[phase]) * 100;
  const accent = phase === "focus" ? "var(--pink)" : "var(--teal)";

  return (
    <SectionCard
      title="Pomodoro"
      accent={phase === "focus" ? "pink" : "teal"}
      icon={<Timer size={18} style={{ color: accent }} />}
      right={
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {completed} ciclo{completed === 1 ? "" : "s"}
        </span>
      }
    >
      <div className="flex flex-wrap gap-1.5 mb-3">
        {(Object.keys(DURATIONS) as Phase[]).map((p) => (
          <button
            key={p}
            onClick={() => setPhaseManual(p)}
            className={`text-[11px] uppercase tracking-wide px-2.5 py-1 rounded-full transition ${
              phase === p
                ? "bg-[color:var(--pink-bg)] text-foreground font-medium"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            {LABEL[p]}
          </button>
        ))}
      </div>

      <div className="text-center py-4">
        <p
          className="font-serif text-5xl tabular-nums"
          style={{ color: accent }}
        >
          {fmt(remaining)}
        </p>
        <p className="text-xs text-muted-foreground mt-1 uppercase tracking-wide">
          {LABEL[phase]}
        </p>
      </div>

      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden mb-3">
        <div
          className="h-full transition-all duration-500"
          style={{ width: `${pct}%`, background: accent }}
        />
      </div>

      <div className="flex items-center justify-center gap-2">
        <button
          onClick={() => setRunning((r) => !r)}
          className="inline-flex items-center gap-1.5 rounded-md text-white px-4 py-2 text-sm font-medium hover:opacity-90 transition"
          style={{ background: accent }}
        >
          {running ? <Pause size={15} /> : <Play size={15} />}
          {running ? "Pausar" : "Iniciar"}
        </button>
        <button
          onClick={reset}
          className="inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-2 text-sm hover:bg-muted transition"
          aria-label="Reiniciar"
        >
          <RotateCcw size={14} />
        </button>
        <button
          onClick={skip}
          className="inline-flex items-center gap-1.5 rounded-md border border-input px-3 py-2 text-sm hover:bg-muted transition"
          aria-label="Pular"
        >
          <SkipForward size={14} />
        </button>
      </div>
    </SectionCard>
  );
}
