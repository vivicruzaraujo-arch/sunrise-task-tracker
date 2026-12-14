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
  workTimeFor,
  type Task,
  type Exercise,
  type TaskKind,
} from "@/lib/store";

const START_H = 6;
const END_H = 24; // exclusive
const HOUR_H = 56; // px per hour
const TOTAL_H = (END_H - START_H) * HOUR_H;

type AddKind = TaskKind | "exercise";

function colorFor(kind: TaskKind | "exercise") {
  if (kind === "work") return "var(--pink)";
  if (kind === "exercise") return "var(--teal)";
  return "var(--pink-soft)";
}

function parseHM(s: string): number | null {
  const [h, m] = s.split(":").map((v) => parseInt(v, 10));
  if (Number.isNaN(h)) return null;
  return h * 60 + (Number.isNaN(m) ? 0 : m);
}

function parseRange(time: string): { startMin: number; endMin: number } | null {
  if (!time) return null;
  if (time.includes("-")) {
    const [a, b] = time.split("-");
    const s = parseHM(a);
    const e = parseHM(b);
    if (s == null || e == null) return null;
    return { startMin: s, endMin: e };
  }
  const s = parseHM(time);
  if (s == null) return null;
  return { startMin: s, endMin: s };
}

interface Block {
  id: string;
  label: string;
  sub: string;
  bg: string;
  startMin: number;
  durationMin: number;
  recurring?: boolean;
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

  const workStr = workTimeFor(settings, dateKey);
  const work = parseRange(workStr);

  const dt = new Date(dateKey + "T00:00:00");
  const formatted = dt.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });

  // Build blocks
  const blocks: Block[] = [];
  allTasks.forEach((t) => {
    const start = t.time ? parseHM(t.time) : null;
    if (start == null) return;
    blocks.push({
      id: t.id,
      label: t.title,
      sub: t.kind === "work" ? "trabalho" : "pessoal",
      bg: colorFor(t.kind),
      startMin: start,
      durationMin: t.duration ?? 60,
      recurring: !!t.recurringId,
    });
  });
  allExercises.forEach((e) => {
    if (!e.time) return;
    const r = parseRange(e.time);
    if (!r) return;
    blocks.push({
      id: e.id,
      label: e.title,
      sub: "exercício",
      bg: colorFor("exercise"),
      startMin: r.startMin,
      durationMin: Math.max(15, r.endMin - r.startMin || 60),
      recurring: !!e.recurringId,
    });
  });

  function topFor(min: number) {
    return ((min - START_H * 60) / 60) * HOUR_H;
  }

  function addAt(hour: number) {
    if (!title.trim()) return;
    const time = `${String(hour).padStart(2, "0")}:00`;
    const dur = duration ? Number(duration) : undefined;
    if (kind === "exercise") {
      const endMin = hour * 60 + (dur ?? 60);
      const eh = Math.floor(endMin / 60);
      const em = endMin % 60;
      const endTime = `${String(eh).padStart(2, "0")}:${String(em).padStart(2, "0")}`;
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

  const hours: number[] = [];
  for (let h = START_H; h < END_H; h++) hours.push(h);

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        className="flex-1 bg-black/30 backdrop-blur-sm"
        onClick={onClose}
      />
      <aside className="w-full sm:w-[520px] bg-card h-full overflow-y-auto shadow-2xl border-l border-border">
        <header className="sticky top-0 bg-card/95 backdrop-blur border-b border-border px-5 py-4 flex items-center justify-between z-10">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Visão do dia
            </p>
            <h3 className="font-serif text-xl first-letter:uppercase truncate">{formatted}</h3>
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
          <p className="px-5 pt-3 text-xs text-muted-foreground">
            <span
              className="inline-block h-2 w-2 rounded-sm align-middle mr-1.5"
              style={{ background: "color-mix(in oklab, var(--pink-bg) 80%, transparent)" }}
            />
            Trabalho: {workStr}
          </p>
        )}

        <div className="px-5 py-4">
          <div
            className="relative"
            style={{ height: TOTAL_H }}
          >
            {/* hour grid */}
            {hours.map((h) => {
              const inWork =
                work && h * 60 >= work.startMin && h * 60 < work.endMin;
              return (
                <div
                  key={h}
                  className="absolute left-0 right-0 flex"
                  style={{ top: (h - START_H) * HOUR_H, height: HOUR_H }}
                >
                  <div className="w-12 shrink-0 pt-1 text-xs text-muted-foreground font-mono">
                    {String(h).padStart(2, "0")}:00
                  </div>
                  <div
                    className={`flex-1 border-l border-t border-dashed border-border relative group ${
                      inWork ? "bg-[color:var(--pink-bg)]/40" : ""
                    }`}
                  >
                    {adding !== h && (
                      <button
                        onClick={() => setAdding(h)}
                        className="absolute top-1 right-1 can-hover:opacity-0 can-hover:group-hover:opacity-100 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-[color:var(--pink)]"
                      >
                        <Plus size={12} /> add
                      </button>
                    )}
                    {adding === h && (
                      <div className="absolute inset-x-1 top-1 bg-card border border-border rounded-md p-2 space-y-2 shadow-md z-10">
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
                            <option value="exercise">Esporte</option>
                          </select>
                          <input
                            type="number"
                            min={0}
                            value={duration}
                            onChange={(e) => setDuration(e.target.value)}
                            placeholder="min"
                            className="w-16 text-xs rounded-md border border-input bg-background px-2 py-1.5"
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
                  </div>
                </div>
              );
            })}

            {/* event blocks layer */}
            <div
              className="absolute left-12 right-0 top-0"
              style={{ height: TOTAL_H }}
            >
              {blocks.map((b) => {
                const top = topFor(b.startMin);
                const height = Math.max(22, (b.durationMin / 60) * HOUR_H - 2);
                if (top < 0 || top > TOTAL_H) return null;
                return (
                  <div
                    key={b.id}
                    className="absolute left-1 right-1 rounded-md px-2 py-1 text-xs text-white shadow-sm overflow-hidden"
                    style={{
                      top: top + 1,
                      height,
                      background: b.bg,
                    }}
                  >
                    <p className="leading-tight flex items-center gap-1 font-medium truncate">
                      {b.label}
                      {b.recurring && <Repeat size={10} className="opacity-90 shrink-0" />}
                    </p>
                    <p className="text-xs uppercase tracking-wide opacity-80">
                      {b.sub} · {b.durationMin}min
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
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
        className="flex items-center gap-1 text-xs uppercase tracking-wide"
        style={{ color: accent }}
      >
        {icon}
        {label}
      </div>
      <p className="font-serif text-lg leading-tight mt-0.5">{value}</p>
    </div>
  );
}
