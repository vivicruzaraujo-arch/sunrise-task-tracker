import { useState } from "react";
import { Plus, Trash2, Dumbbell, Check } from "lucide-react";
import { actions, type Exercise } from "@/lib/store";
import { SectionCard, Progress } from "../SectionCard";

export function HealthSection({
  dateKey,
  exercises,
}: {
  dateKey: string;
  exercises: Exercise[];
}) {
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const done = exercises.filter((e) => e.done).length;
  const pct = exercises.length ? (done / exercises.length) * 100 : 0;

  function add() {
    if (!title.trim()) return;
    actions.addExercise(dateKey, { title: title.trim(), time });
    setTitle("");
    setTime("");
  }

  return (
    <SectionCard
      title="Saúde & exercícios"
      accent="teal"
      icon={<Dumbbell size={18} className="text-[color:var(--teal)]" />}
      right={
        <span className="text-xs text-[color:var(--teal-deep)] font-medium whitespace-nowrap">
          {Math.round(pct)}% concluído
        </span>
      }
    >
      <Progress value={pct} color="teal" />

      <ul className="mt-4 divide-y divide-border">
        {exercises.length === 0 && (
          <li className="text-sm text-muted-foreground py-3">
            Sem atividades agendadas.
          </li>
        )}
        {exercises.map((e) => (
          <li key={e.id} className="flex items-center gap-3 py-2.5 group">
            <button
              onClick={() => actions.toggleExercise(dateKey, e.id)}
              className={`shrink-0 h-7 w-7 rounded-full grid place-items-center border-2 transition ${
                e.done
                  ? "bg-[color:var(--teal)] border-[color:var(--teal)] text-white"
                  : "border-border text-muted-foreground hover:border-[color:var(--teal)]"
              }`}
              aria-label="Marcar"
            >
              <Check size={14} className={e.done ? "animate-check" : ""} />
            </button>
            <div className="flex-1 min-w-0">
              <p className={`text-sm ${e.done ? "line-through text-muted-foreground" : ""}`}>
                {e.title}
              </p>
              {e.time && <p className="text-xs text-muted-foreground">{e.time}</p>}
            </div>
            <button
              onClick={() => actions.removeExercise(dateKey, e.id)}
              className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition"
            >
              <Trash2 size={15} />
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="Ex: Corrida 30min"
          className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="rounded-md border border-input bg-background px-2 py-2 text-sm"
        />
        <button
          onClick={add}
          className="inline-flex items-center justify-center gap-1 rounded-md bg-[color:var(--teal)] text-white px-3 py-2 text-sm font-medium hover:opacity-90 transition"
        >
          <Plus size={16} /> Adicionar
        </button>
      </div>
    </SectionCard>
  );
}
