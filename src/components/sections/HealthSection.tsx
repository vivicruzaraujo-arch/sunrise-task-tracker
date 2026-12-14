import { useState } from "react";
import { Plus, Trash2, Dumbbell, Check, Flame, Repeat } from "lucide-react";
import {
  actions,
  type Exercise,
  type RecurrenceFrequency,
} from "@/lib/store";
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

const FREQ_LABEL: Record<RecurrenceFrequency, string> = {
  daily: "Todos os dias",
  weekdays: "Dias úteis (seg–sex)",
  weekly: "Semanal (mesmo dia)",
};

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
  const [fixed, setFixed] = useState(false);
  const [frequency, setFrequency] = useState<RecurrenceFrequency>("daily");
  const [endMode, setEndMode] = useState<"never" | "on">("never");
  const [endDate, setEndDate] = useState("");

  const done = exercises.filter((e) => e.done).length;
  const pct = exercises.length ? (done / exercises.length) * 100 : 0;
  const totalKcal = exercises.reduce((s, e) => s + (Number(e.kcal) || 0), 0);

  function add() {
    if (!title) return;
    const time =
      startTime && endTime ? `${startTime}-${endTime}` : startTime || endTime || "";
    if (fixed) {
      actions.addRecurringExercise({
        title,
        time,
        kcal: kcal ? Number(kcal) : undefined,
        frequency,
        startDate: dateKey,
        endDate: endMode === "on" && endDate ? endDate : undefined,
      });
    } else {
      actions.addExercise(dateKey, {
        title,
        time,
        endTime: endTime || undefined,
        kcal: kcal ? Number(kcal) : undefined,
      });
    }
    setKcal("");
    setStartTime("");
    setEndTime("");
    setFixed(false);
    setFrequency("daily");
    setEndMode("never");
    setEndDate("");
  }

  function toggle(e: Exercise) {
    if (e.recurringId) actions.toggleRecurringExerciseDone(dateKey, e.recurringId);
    else actions.toggleExercise(dateKey, e.id);
  }

  function remove(e: Exercise) {
    if (e.recurringId) {
      const ok = window.confirm(
        `"${e.title}" é fixo.\n\nOK = remover só hoje · Cancelar = abre opção de excluir o horário fixo.`,
      );
      if (ok) {
        actions.skipRecurringExerciseForDay(dateKey, e.recurringId);
      } else if (
        window.confirm(`Excluir o horário fixo de "${e.title}" em todos os dias?`)
      ) {
        actions.removeRecurringExercise(e.recurringId);
      }
    } else {
      actions.removeExercise(dateKey, e.id);
    }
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
            {Math.round(pct)}%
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
              onClick={() => toggle(e)}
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
              <p
                className={`text-sm flex items-center gap-1.5 ${
                  e.done ? "line-through text-muted-foreground" : ""
                }`}
              >
                <span className="truncate">{e.title}</span>
                {e.recurringId && (
                  <Repeat
                    size={12}
                    className="text-[color:var(--teal)] shrink-0"
                  />
                )}
              </p>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                {e.time && <span>{e.time}</span>}
                {e.kcal ? (
                  <span className="inline-flex items-center gap-1">
                    <Flame size={11} /> {e.kcal} kcal
                  </span>
                ) : null}
              </div>
            </div>
            <button
              onClick={() => remove(e)}
              className="p-2 -m-1 rounded-full can-hover:opacity-0 can-hover:group-hover:opacity-100 text-muted-foreground hover:text-destructive transition shrink-0"
              aria-label="Excluir"
            >
              <Trash2 size={15} />
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-4 space-y-2">
        <select
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        >
          {WORKOUT_OPTIONS.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <div className="flex flex-wrap gap-2">
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={kcal}
            onChange={(e) => setKcal(e.target.value)}
            placeholder="kcal"
            className="flex-1 min-w-[5rem] rounded-md border border-input bg-background px-2 py-2 text-sm"
          />
          <input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="rounded-md border border-input bg-background px-2 py-2 text-sm"
          />
          <span className="text-muted-foreground text-sm self-center">–</span>
          <input
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="rounded-md border border-input bg-background px-2 py-2 text-sm"
          />
        </div>
        <button
          onClick={add}
          className="w-full inline-flex items-center justify-center gap-1 rounded-md bg-[color:var(--teal)] text-white px-3 py-2 text-sm font-medium hover:opacity-90 transition"
        >
          <Plus size={16} /> Adicionar treino
        </button>

        <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
          <input
            type="checkbox"
            checked={fixed}
            onChange={(e) => setFixed(e.target.checked)}
            className="accent-[color:var(--teal)]"
          />
          <Repeat size={12} /> Fixar este horário
        </label>

        {fixed && (
          <div className="rounded-md bg-[color:var(--teal-soft)]/60 p-3 grid sm:grid-cols-2 gap-2 text-xs">
            <label className="flex flex-col gap-1">
              <span className="text-muted-foreground uppercase tracking-wide text-xs">
                Frequência
              </span>
              <select
                value={frequency}
                onChange={(e) =>
                  setFrequency(e.target.value as RecurrenceFrequency)
                }
                className="rounded-md border border-input bg-background px-2 py-1.5"
              >
                {(Object.keys(FREQ_LABEL) as RecurrenceFrequency[]).map((f) => (
                  <option key={f} value={f}>
                    {FREQ_LABEL[f]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-muted-foreground uppercase tracking-wide text-xs">
                Termina em
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={endMode}
                  onChange={(e) => setEndMode(e.target.value as "never" | "on")}
                  className="rounded-md border border-input bg-background px-2 py-1.5"
                >
                  <option value="never">Nunca</option>
                  <option value="on">Data...</option>
                </select>
                {endMode === "on" && (
                  <input
                    type="date"
                    value={endDate}
                    min={dateKey}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="flex-1 rounded-md border border-input bg-background px-2 py-1.5"
                  />
                )}
              </div>
            </label>
          </div>
        )}
      </div>
    </SectionCard>
  );
}
