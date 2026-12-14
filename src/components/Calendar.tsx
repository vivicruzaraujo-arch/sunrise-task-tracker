import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useAllDays, todayKey } from "@/lib/store";
import { DayPanel } from "./DayPanel";

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function Calendar() {
  const today = todayKey();
  const [view, setView] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selected, setSelected] = useState<string | null>(null);
  const days = useAllDays();

  const cells = useMemo(() => {
    const first = new Date(view.year, view.month, 1);
    const startWeekday = first.getDay();
    const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
    const arr: { key: string; day: number; inMonth: boolean }[] = [];

    // Leading blanks (from previous month, for grid alignment)
    for (let i = 0; i < startWeekday; i++) {
      const d = new Date(view.year, view.month, -(startWeekday - 1 - i));
      arr.push({
        key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        day: d.getDate(),
        inMonth: false,
      });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      arr.push({
        key: `${view.year}-${pad(view.month + 1)}-${pad(d)}`,
        day: d,
        inMonth: true,
      });
    }
    // Trailing to fill to 6 rows * 7
    while (arr.length % 7 !== 0) {
      const last = new Date(arr[arr.length - 1].key + "T00:00:00");
      last.setDate(last.getDate() + 1);
      arr.push({
        key: `${last.getFullYear()}-${pad(last.getMonth() + 1)}-${pad(last.getDate())}`,
        day: last.getDate(),
        inMonth: false,
      });
    }
    return arr;
  }, [view]);

  const monthLabel = new Date(view.year, view.month, 1).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });

  function shift(delta: number) {
    setView((v) => {
      const d = new Date(v.year, v.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }

  return (
    <div className="card-base p-5 md:p-7">
      <header className="flex items-center justify-between mb-6">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Planner mensal
          </p>
          <h2 className="font-serif text-2xl md:text-3xl first-letter:uppercase">{monthLabel}</h2>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => shift(-1)}
            className="h-9 w-9 grid place-items-center rounded-full hover:bg-muted"
            aria-label="Mês anterior"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            onClick={() => {
              const d = new Date();
              setView({ year: d.getFullYear(), month: d.getMonth() });
            }}
            className="text-xs px-3 py-1.5 rounded-full bg-[color:var(--pink-bg)] text-[color:var(--teal-deep)] hover:opacity-80"
          >
            Hoje
          </button>
          <button
            onClick={() => shift(1)}
            className="h-9 w-9 grid place-items-center rounded-full hover:bg-muted"
            aria-label="Próximo mês"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </header>

      <div className="grid grid-cols-7 mb-2">
        {WEEKDAYS.map((w) => (
          <div
            key={w}
            className="text-xs uppercase tracking-wider text-muted-foreground text-center font-medium"
          >
            {w}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 md:gap-2">
        {cells.map((c) => {
          const d = days[c.key];
          const hasTasks = d?.tasks.some((t) => !t.done);
          const hasExercise = (d?.exercises.length ?? 0) > 0;
          const isToday = c.key === today;
          return (
            <button
              key={c.key}
              onClick={() => setSelected(c.key)}
              className={`aspect-square sm:aspect-[4/3] rounded-lg border text-left p-2 flex flex-col transition ${
                c.inMonth
                  ? "bg-card border-border hover:border-[color:var(--pink)]"
                  : "bg-muted/30 border-transparent text-muted-foreground"
              } ${isToday ? "ring-2 ring-[color:var(--pink)]" : ""}`}
            >
              <span
                className={`text-sm ${
                  isToday ? "font-bold text-[color:var(--pink)]" : ""
                }`}
              >
                {c.day}
              </span>
              <div className="mt-auto flex items-center gap-1">
                {hasTasks && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--pink)]" />
                )}
                {hasExercise && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--teal)]" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      <footer className="mt-6 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[color:var(--pink)]" />
          Tarefas pendentes
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[color:var(--teal)]" />
          Atividade física
        </span>
      </footer>

      {selected && (
        <DayPanel dateKey={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}
