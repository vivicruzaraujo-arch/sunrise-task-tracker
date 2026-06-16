import { X, Plus, Flame, Wallet, BookOpen } from "lucide-react";
import { useState } from "react";
import { actions, getDay, summarize, type Task } from "@/lib/store";

const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 6 to 23

function colorFor(t: Task) {
  if (t.kind === "work") return "var(--pink)";
  return "var(--pink-soft)";
}

export function DayPanel({
  dateKey,
  onClose,
}: {
  dateKey: string;
  onClose: () => void;
}) {
  const day = getDay(dateKey);
  const sum = summarize(day);
  const [adding, setAdding] = useState<number | null>(null);
  const [title, setTitle] = useState("");

  const dt = new Date(dateKey + "T00:00:00");
  const formatted = dt.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });

  function slotItems(hour: number) {
    const items: { label: string; bg: string; sub?: string }[] = [];
    day.tasks.forEach((t) => {
      if (t.time && parseInt(t.time.split(":")[0], 10) === hour) {
        items.push({
          label: t.title,
          bg: colorFor(t),
          sub: t.kind === "work" ? "trabalho" : "pessoal",
        });
      }
    });
    day.exercises.forEach((e) => {
      if (e.time && parseInt(e.time.split(":")[0], 10) === hour) {
        items.push({
          label: e.title,
          bg: "var(--teal)",
          sub: "exercício",
        });
      }
    });
    return items;
  }

  function addAt(hour: number) {
    if (!title.trim()) return;
    actions.addTask(dateKey, {
      title: title.trim(),
      time: `${String(hour).padStart(2, "0")}:00`,
      priority: "Média",
      kind: "personal",
    });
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

        <ol className="px-5 py-4 space-y-1">
          {HOURS.map((h) => {
            const items = slotItems(h);
            return (
              <li key={h} className="flex gap-3">
                <div className="w-12 shrink-0 pt-2 text-xs text-muted-foreground font-mono">
                  {String(h).padStart(2, "0")}:00
                </div>
                <div className="flex-1 py-1.5 min-h-[44px] border-l border-dashed border-border pl-3 group relative">
                  {items.length === 0 && adding !== h && (
                    <button
                      onClick={() => setAdding(h)}
                      className="opacity-0 group-hover:opacity-100 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-[color:var(--pink)]"
                    >
                      <Plus size={12} /> adicionar
                    </button>
                  )}
                  {adding === h && (
                    <div className="flex gap-2">
                      <input
                        autoFocus
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") addAt(h);
                          if (e.key === "Escape") setAdding(null);
                        }}
                        placeholder="O que vai acontecer?"
                        className="flex-1 text-sm rounded-md border border-input bg-background px-2 py-1.5"
                      />
                      <button
                        onClick={() => addAt(h)}
                        className="text-xs px-3 rounded-md bg-[color:var(--pink)] text-white"
                      >
                        OK
                      </button>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    {items.map((it, i) => (
                      <div
                        key={i}
                        className="rounded-md px-3 py-1.5 text-sm text-white shadow-sm"
                        style={{ background: it.bg }}
                      >
                        <p className="leading-tight">{it.label}</p>
                        {it.sub && (
                          <p className="text-[10px] uppercase tracking-wide opacity-80">
                            {it.sub}
                          </p>
                        )}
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
