import { useState } from "react";
import { Plus, Trash2, Briefcase, User } from "lucide-react";
import { actions, type Priority, type TaskKind, type Task } from "@/lib/store";
import { SectionCard, Progress } from "../SectionCard";

const priorityStyles: Record<Priority, string> = {
  Alta: "bg-[color:var(--pink)] text-white",
  Média: "bg-[color:var(--pink-soft)] text-[color:var(--teal-deep)]",
  Baixa: "bg-[color:var(--teal-soft)] text-[color:var(--teal-deep)]",
};

export function TasksSection({
  dateKey,
  tasks,
  kind,
}: {
  dateKey: string;
  tasks: Task[];
  kind: TaskKind;
}) {
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const [priority, setPriority] = useState<Priority>("Média");

  const done = tasks.filter((t) => t.done).length;
  const pct = tasks.length ? (done / tasks.length) * 100 : 0;
  const isWork = kind === "work";

  function add() {
    if (!title.trim()) return;
    actions.addTask(dateKey, { title: title.trim(), time, priority, kind });
    setTitle("");
    setTime("");
    setPriority("Média");
  }

  return (
    <SectionCard
      title={isWork ? "Tarefas do trabalho" : "Tarefas pessoais"}
      accent={isWork ? "pink" : "pink-soft"}
      icon={
        isWork ? (
          <Briefcase size={18} className="text-[color:var(--pink)]" />
        ) : (
          <User size={18} className="text-[color:var(--pink-soft)]" />
        )
      }
      right={
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {done} de {tasks.length} concluídas
        </span>
      }
    >
      <Progress value={pct} color={isWork ? "pink" : "pink-soft"} />

      <ul className="mt-4 divide-y divide-border">
        {tasks.length === 0 && (
          <li className="text-sm text-muted-foreground py-3">
            Nenhuma tarefa por enquanto.
          </li>
        )}
        {tasks.map((t) => (
          <li key={t.id} className="flex items-center gap-3 py-2.5 group">
            <button
              onClick={() => actions.toggleTask(dateKey, t.id)}
              aria-label="Marcar"
              className={`shrink-0 h-5 w-5 rounded-md border-2 grid place-items-center transition-all ${
                t.done
                  ? "bg-[color:var(--pink)] border-[color:var(--pink)]"
                  : "border-border hover:border-[color:var(--pink)]"
              }`}
            >
              {t.done && (
                <svg
                  viewBox="0 0 24 24"
                  className="h-3.5 w-3.5 text-white animate-check"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
            </button>
            <div className="flex-1 min-w-0">
              <p
                className={`text-sm ${
                  t.done ? "line-through text-muted-foreground" : ""
                }`}
              >
                {t.title}
              </p>
              {t.time && (
                <p className="text-xs text-muted-foreground">{t.time}</p>
              )}
            </div>
            <span
              className={`shrink-0 text-[10px] uppercase tracking-wide px-2 py-0.5 rounded-full font-medium ${priorityStyles[t.priority]}`}
            >
              {t.priority}
            </span>
            <button
              onClick={() => actions.removeTask(dateKey, t.id)}
              className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition"
              aria-label="Excluir"
            >
              <Trash2 size={15} />
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-[1fr_auto_auto_auto] gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="Nova tarefa..."
          className="rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[color:var(--pink)]/40"
        />
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="rounded-md border border-input bg-background px-2 py-2 text-sm"
        />
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as Priority)}
          className="rounded-md border border-input bg-background px-2 py-2 text-sm"
        >
          <option>Alta</option>
          <option>Média</option>
          <option>Baixa</option>
        </select>
        <button
          onClick={add}
          className="inline-flex items-center justify-center gap-1 rounded-md bg-[color:var(--pink)] text-white px-3 py-2 text-sm font-medium hover:opacity-90 transition"
        >
          <Plus size={16} /> Adicionar
        </button>
      </div>
    </SectionCard>
  );
}
