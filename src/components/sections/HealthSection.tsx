import { useState } from "react";
import { Plus, Trash2, Dumbbell, Check, Flame } from "lucide-react";
import { actions, type Exercise } from "@/lib/store";
import { SectionCard, Progress } from "../SectionCard";

const WORKOUT_OPTIONS = [
  "Futevôlei",
  "Beach Tennis",
  "Musculação Superiores",
  "Musculação Glúteo",
  "Musculação Quadríceps",
  "Corrida",
  "Cardio leve",
];

export function HealthSection({
  dateKey,
  exercises,
}: {
  dateKey: string;
  exercises: Exercise[];
}) {
  const [title, setTitle] = useState<string>(WORKOUT_OPTIONS[0]);
  const [kcal, setKcal] = useState<string>("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");

  const done = exercises.filter((e) => e.done).length;
  const pct = exercises.length ? (done / exercises.length) * 100 : 0;
  const totalKcal = exercises.reduce((s, e) => s + (Number(e.kcal) || 0), 0);

  function add() {
    if (!title) return;
    const time =
      startTime && endTime ? `${startTime}-${endTime}` : startTime || endTime || "";
    actions.addExercise(dateKey, {
      title,
      time,
      endTime: endTime || undefined,
      kcal: kcal ? Number(kcal) : undefined,
    });
    setKcal("");
    setStartTime("");
    setEndTime("");
  }

  function formatTime(e: Exercise) {
    if (!e.time) return "";
    return e.time;
  }

  return (
    <SectionCard
      title="Saúde & exercícios"
      accent="teal"
      icon={<Dumbbell size={18} className="text-[color:var(--teal)]" />}
      right={
        <div className="flex items-center gap-3 text-xs whitespace-nowrap">
          <span className="inline-flex items-center gap-1 text-[color:var(--teal-deep)] font-medium">
            <Flame size={13} /> {totalKcal} kcal
          </span>
          <span className="text-[color:var(--teal-deep)] font-medium">
            {Math.round(pct)}% concluído
          </span>
        </div>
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
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                {e.time && <span>{formatTime(e)}</span>}
                {e.kcal ? (
                  <span className="inline-flex items-center gap-1">
                    <Flame size={11} /> {e.kcal} kcal
                  </span>
                ) : null}
              </div>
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

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
        <select
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          {WORKOUT_OPTIONS.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={kcal}
          onChange={(e) => setKcal(e.target.value)}
          placeholder="Calorias (kcal)"
          className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        />
        <div className="flex items-center gap-2">
          <input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="flex-1 rounded-md border border-input bg-background px-2 py-2 text-sm"
          />
          <span className="text-muted-foreground text-sm">–</span>
          <input
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="flex-1 rounded-md border border-input bg-background px-2 py-2 text-sm"
          />
        </div>
        <button
          onClick={add}
          className="inline-flex items-center justify-center gap-1 rounded-md bg-[color:var(--teal)] text-white px-3 py-2 text-sm font-medium hover:opacity-90 transition"
        >
          <Plus size={16} /> Adicionar treino
        </button>
      </div>
    </SectionCard>
  );
}
