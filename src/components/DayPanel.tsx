import { X, Plus, Flame, Wallet, BookOpen, Repeat } from "lucide-react";
import { useState } from "react";
import {
  actions,
  useDay,
  summarize,
  useRecurring,
  useRecurringExercises,
  useSettings,
  expandRecurringForDay,
  expandRecurringExercisesForDay,
  type Task,
  type Exercise,
  type TaskKind,
} from "@/lib/store";

const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 6 to 23

type AddKind = TaskKind | "exercise";

function colorFor(t: Task) {
  if (t.kind === "work") return "var(--pink)";
  return "var(--pink-soft)";
}

function parseRange(time: string): { startH: number; endH: number } | null {
  if (!time) return null;
  if (time.includes("-")) {
    const [a, b] = time.split("-");
    const ah = parseInt(a.split(":")[0], 10);
    const bh = parseInt(b.split(":")[0], 10);
    if (Number.isNaN(ah) || Number.isNaN(bh)) return null;
    return { startH: ah, endH: bh };
  }
  const h = parseInt(time.split(":")[0], 10);
  if (Number.isNaN(h)) return null;
  return { startH: h, endH: h };
}

export function DayPanel({
  dateKey,
  onClose,
}: {
  dateKey: string;
  onClose: () => void;
}) {
  const dayBase = useDay(dateKey);
  const settings = useSettings();
  const recurring = useRecurring();
  const recurringEx = useRecurringExercises();

  const recurringTasks = expandRecurringForDay(dateKey, recurring, dayBase);
  const recurringExercises = expandRecurringExercisesForDay(
    dateKey,
    recurringEx,
    dayBase,
  );
  const allTasks: Task[] = [...dayBase.tasks, ...recurringTasks];
  const allExercises: Exercise[] = [...dayBase.exercises, ...recurringExercises];

  const sum = summarize({ ...dayBase, exercises: allExercises });
  const [adding, setAdding] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [duration, setDuration] = useState("60");
  const [kind, setKind] = useState<AddKind>("personal");

  const work = parseRange(settings.workTime || "");

  const dt = new Date(dateKey + "T00:00:00");
  const formatted = dt.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });

  function slotItems(hour: number) {
    const items: { label: string; bg: string; sub?: string; recurring?: boolean; duration?: number }[] = [];
    allTasks.forEach((t) => {
      if (t.time && parseInt(t.time.split(":")[0], 10) === hour) {
        items.push({
          label: t.title,
          bg: colorFor(t),
          sub: t.kind === "work" ? "trabalho" : "pessoal",
          recurring: !!t.recurringId,
          duration: t.duration,
        });
      }
    });
    allExercises.forEach((e) => {
      if (e.time) {
        const h = parseInt(e.time.split(":")[0], 10);
        if (h === hour) {
          items.push({
            label: e.title,
            bg: "var(--teal)",
            sub: "exercício",
            recurring: !!e.recurringId,
          });
        }
      }
    });
    return items;
  }

  function addAt(hour: number) {
    if (!title.trim()) return;
    const time = `${String(hour).padStart(2, "0")}:00`;
    const dur = duration ? Number(duration) : undefined;
    if (kind === "exercise") {
      const endH = hour + Math.ceil((dur ?? 60) / 60);
      const endTime = `${String(Math.min(23, endH)).padStart(2, "0")}:00`;
      actions.addExercise(dateKey, {
        title: title.trim(),
        time: `${time}-${endTime}`,
        endTime,
      });
    } else {
      actions.addTask(dateKey, {
        title: title.trim(),
        time,
        duration: dur,
        priority: "Média",
        kind,
      });
    }
    setTitle("");
    setAdding(null);
  }

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="flex-1 bg-black/30 backdrop-blur-sm"
        onClick={onClose}
      />
      <aside className="w-full sm:w-[480px] bg-card h-full overflow-y-auto shadow-2xl border-l border-border">
        <header className="sticky top-0 bg-card/95 backdrop-blur border-b border-border px-5 py-4 flex items-center justify-between z-10">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
              Visão do dia
            </p>
            <h3 className="font-serif text-xl capitalize truncate">{formatted}</h3>
          </div>
          <button
            onClick={onClose}
            className="h-9 w-9 grid place-items-center rounded-full hover:bg-muted"
          >
            <X size={18} />
          </button>
        </header>

        <div className="px-5 py-4 grid grid-cols-3 gap-2 border-b border-border">
          <Summary icon={<Flame size={14} />} label="kcal" value={sum.kcal} accent="var(--pink)" />
          <Summary
            icon={<Wallet size={14} />}
            label="gasto"
            value={`R$ ${sum.spent.toFixed(0)}`}
            accent="var(--teal-deep)"
          />
          <Summary
            icon={<BookOpen size={14} />}
            label="págs"
            value={sum.pages}
            accent="var(--teal)"
          />
        </div>

        {work && (
          <p className="px-5 pt-3 text-[11px] text-muted-foreground">
            <span
              className="inline-block h-2 w-2 rounded-sm align-middle mr-1.5"
              style={{ background: "color-mix(in oklab, var(--pink-bg) 80%, transparent)" }}
            />
            Trabalho: {settings.workTime}
          </p>
        )}

        <ol className="px-5 py-4 space-y-1">
          {HOURS.map((h) => {
            const items = slotItems(h);
            const inWork = work && h >= work.startH && h < work.endH;
            return (
              <li key={h} className="flex gap-3">
                <div className="w-12 shrink-0 pt-2 text-xs text-muted-foreground font-mono">
                  {String(h).padStart(2, "0")}:00
                </div>
                <div
                  className={`flex-1 py-1.5 min-h-[44px] border-l border-dashed border-border pl-3 group relative rounded-r-md ${
                    inWork ? "bg-[color:var(--pink-bg)]/40" : ""
                  }`}
                >
                  {items.length === 0 && adding !== h && (
                    <button
                      onClick={() => setAdding(h)}
                      className="opacity-0 group-hover:opacity-100 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-[color:var(--pink)]"
                    >
                      <Plus size={12} /> adicionar
                    </button>
                  )}
                  {adding === h && (
                    <div className="space-y-2">
                      <input
                        autoFocus
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") addAt(h);
                          if (e.key === "Escape") setAdding(null);
                        }}
                        placeholder="O que vai acontecer?"
                        className="w-full text-sm rounded-md border border-input bg-background px-2 py-1.5"
                      />
                      <div className="flex gap-2">
                        <select
                          value={kind}
                          onChange={(e) => setKind(e.target.value as AddKind)}
                          className="flex-1 text-xs rounded-md border border-input bg-background px-2 py-1.5"
                        >
                          <option value="personal">Pessoal</option>
                          <option value="work">Trabalho</option>
                          <option value="exercise">Esporte / Exercício</option>
                        </select>
                        <input
                          type="number"
                          min={0}
                          value={duration}
                          onChange={(e) => setDuration(e.target.value)}
                          placeholder="min"
                          title="Duração (minutos)"
                          className="w-20 text-xs rounded-md border border-input bg-background px-2 py-1.5"
                        />
                        <button
                          onClick={() => addAt(h)}
                          className="text-xs px-3 rounded-md bg-[color:var(--pink)] text-white"
                        >
                          OK
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    {items.map((it, i) => (
                      <div
                        key={i}
                        className="rounded-md px-3 py-1.5 text-sm text-white shadow-sm"
                        style={{ background: it.bg }}
                      >
                        <p className="leading-tight flex items-center gap-1.5">
                          {it.label}
                          {it.recurring && <Repeat size={11} className="opacity-90" />}
                        </p>
                        <p className="text-[10px] uppercase tracking-wide opacity-80">
                          {it.sub}
                          {it.duration ? ` · ${it.duration} min` : ""}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </aside>
    </div>
  );
}

function Summary({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  accent: string;
}) {
  return (
    <div className="rounded-lg bg-muted/60 px-3 py-2">
      <div
        className="flex items-center gap-1 text-[10px] uppercase tracking-wide"
        style={{ color: accent }}
      >
        {icon}
        {label}
      </div>
      <p className="font-serif text-lg leading-tight mt-0.5">{value}</p>
    </div>
  );
}
