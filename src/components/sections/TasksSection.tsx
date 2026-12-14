import { useState } from "react";
import { Plus, Trash2, Briefcase, User, Repeat, Pencil, Check, X, NotebookPen } from "lucide-react";
import {
  actions,
  type Priority,
  type TaskKind,
  type Task,
  type RecurrenceFrequency,
} from "@/lib/store";
import { SectionCard, Progress } from "../SectionCard";

const priorityStyles: Record<Priority, string> = {
  Alta: "bg-[color:var(--pink)] text-white",
  Média: "bg-[color:var(--pink-soft)] text-[color:var(--teal-deep)]",
  Baixa: "bg-[color:var(--teal-soft)] text-[color:var(--teal-deep)]",
};

const FREQ_LABEL: Record<RecurrenceFrequency, string> = {
  daily: "Todos os dias",
  weekdays: "Dias úteis (seg–sex)",
  weekly: "Semanal (mesmo dia)",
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
  const [duration, setDuration] = useState("");
  const [priority, setPriority] = useState<Priority>("Média");
  const [recurring, setRecurring] = useState(false);
  const [frequency, setFrequency] = useState<RecurrenceFrequency>("daily");
  const [endMode, setEndMode] = useState<"never" | "on">("never");
  const [endDate, setEndDate] = useState("");

  // edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [eTitle, setETitle] = useState("");
  const [eTime, setETime] = useState("");
  const [eDuration, setEDuration] = useState("");
  const [ePriority, setEPriority] = useState<Priority>("Média");
  const [eDate, setEDate] = useState(dateKey);

  // notes state
  const [notesOpenId, setNotesOpenId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const done = tasks.filter((t) => t.done).length;
  const pct = tasks.length ? (done / tasks.length) * 100 : 0;
  const isWork = kind === "work";

  function add() {
    if (!title.trim()) return;
    const dur = duration ? Number(duration) : undefined;
    if (recurring) {
      actions.addRecurring({
        title: title.trim(),
        time,
        duration: dur,
        priority,
        kind,
        frequency,
        startDate: dateKey,
        endDate: endMode === "on" && endDate ? endDate : undefined,
      });
    } else {
      actions.addTask(dateKey, {
        title: title.trim(),
        time,
        duration: dur,
        priority,
        kind,
      });
    }
    setTitle("");
    setTime("");
    setDuration("");
    setPriority("Média");
    setRecurring(false);
    setFrequency("daily");
    setEndMode("never");
    setEndDate("");
  }

  function toggle(t: Task) {
    if (t.recurringId) actions.toggleRecurringDone(dateKey, t.recurringId);
    else actions.toggleTask(dateKey, t.id);
  }

  function startEdit(t: Task) {
    setEditingId(t.id);
    setETitle(t.title);
    setETime(t.time ?? "");
    setEDuration(t.duration ? String(t.duration) : "");
    setEPriority(t.priority);
    setEDate(dateKey);
  }
  function cancelEdit() {
    setEditingId(null);
  }
  function saveEdit(t: Task) {
    const patch = {
      title: eTitle.trim() || t.title,
      time: eTime,
      duration: eDuration ? Number(eDuration) : undefined,
      priority: ePriority,
    };
    const moved = eDate && eDate !== dateKey;
    if (t.recurringId) {
      if (moved) {
        // move só esta ocorrência: pula hoje e cria uma tarefa avulsa no novo dia
        actions.skipRecurringForDay(dateKey, t.recurringId);
        actions.addTask(eDate, { ...patch, kind, notes: t.notes });
      } else {
        actions.updateRecurring(t.recurringId, patch);
      }
    } else {
      actions.updateTask(dateKey, t.id, patch);
      if (moved) actions.moveTask(dateKey, t.id, eDate);
    }
    setEditingId(null);
  }

  function toggleNotes(t: Task) {
    if (notesOpenId === t.id) {
      saveNote(t);
      setNotesOpenId(null);
      return;
    }
    setNotesOpenId(t.id);
    setNoteDraft(t.notes ?? "");
  }
  function saveNote(t: Task) {
    const value = noteDraft;
    if ((t.notes ?? "") === value) return;
    if (t.recurringId) {
      actions.updateRecurring(t.recurringId, { notes: value });
    } else {
      actions.updateTask(dateKey, t.id, { notes: value });
    }
  }

  function remove(t: Task) {
    if (t.recurringId) {
      const ok = window.confirm(
        `"${t.title}" é recorrente.\n\nOK = excluir só hoje · Cancelar = abre opção de excluir a série.`,
      );
      if (ok) {
        actions.skipRecurringForDay(dateKey, t.recurringId);
      } else {
        if (
          window.confirm(
            `Excluir a recorrência inteira de "${t.title}"? Isso remove em todos os dias.`,
          )
        ) {
          actions.removeRecurring(t.recurringId);
        }
      }
    } else {
      actions.removeTask(dateKey, t.id);
    }
  }

  return (
    <SectionCard
      title={isWork ? "Tarefas do trabalho" : "Tarefas pessoais"}
      accent={isWork ? "pink" : "pink-soft"}
      icon={
        isWork ? (
          <Briefcase size={18} className="text-[color:var(--pink)]" />
        ) : (
          <User size={18} className="text-[color:var(--strawberry)]" />
        )
      }
      right={
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {done}/{tasks.length}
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
          <li key={t.id} className="py-2.5 group">
            {editingId === t.id ? (
              <div className="space-y-2">
                <input
                  value={eTitle}
                  onChange={(e) => setETitle(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm"
                />
                <div className="flex flex-wrap gap-2">
                  <input
                    type="date"
                    value={eDate}
                    onChange={(e) => setEDate(e.target.value)}
                    title="Dia da tarefa"
                    className="rounded-md border border-input bg-background px-2 py-1.5 text-xs"
                  />
                  <input
                    type="time"
                    value={eTime}
                    onChange={(e) => setETime(e.target.value)}
                    className="rounded-md border border-input bg-background px-2 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    value={eDuration}
                    onChange={(e) => setEDuration(e.target.value)}
                    placeholder="min"
                    className="w-20 rounded-md border border-input bg-background px-2 py-1.5 text-xs"
                  />
                  <select
                    value={ePriority}
                    onChange={(e) => setEPriority(e.target.value as Priority)}
                    className="rounded-md border border-input bg-background px-2 py-1.5 text-xs"
                  >
                    <option>Alta</option>
                    <option>Média</option>
                    <option>Baixa</option>
                  </select>
                  <button
                    onClick={() => saveEdit(t)}
                    className="ml-auto inline-flex items-center gap-1 rounded-md bg-[color:var(--pink)] text-white px-3 py-1.5 text-xs"
                  >
                    <Check size={13} /> Salvar
                  </button>
                  <button
                    onClick={cancelEdit}
                    className="inline-flex items-center gap-1 rounded-md border border-input px-3 py-1.5 text-xs"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  onClick={() => toggle(t)}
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
                <button
                  type="button"
                  onClick={() => toggleNotes(t)}
                  className="flex-1 min-w-0 text-left"
                  title={t.notes ? "Ver nota" : "Adicionar nota"}
                >
                  <p
                    className={`text-sm flex items-center gap-1.5 ${
                      t.done ? "line-through text-muted-foreground" : ""
                    }`}
                  >
                    <span className="truncate">{t.title}</span>
                    {t.recurringId && (
                      <Repeat
                        size={12}
                        className="text-[color:var(--teal)] shrink-0"
                      />
                    )}
                    {t.notes && t.notes.trim().length > 0 && (
                      <NotebookPen
                        size={12}
                        className="text-[color:var(--teal-deep)] shrink-0"
                      />
                    )}
                  </p>
                  {(t.time || t.duration) && (
                    <p className="text-xs text-muted-foreground">
                      {t.time}
                      {t.duration ? ` · ${t.duration} min` : ""}
                    </p>
                  )}
                </button>
                <span
                  className={`shrink-0 text-xs uppercase tracking-wide px-2 py-0.5 rounded-full font-medium ${priorityStyles[t.priority]}`}
                >
                  {t.priority}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => startEdit(t)}
                    className="p-2 -m-1 rounded-full can-hover:opacity-0 can-hover:group-hover:opacity-100 text-muted-foreground hover:text-[color:var(--pink)] transition"
                    aria-label="Editar"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    onClick={() => remove(t)}
                    className="p-2 -m-1 rounded-full can-hover:opacity-0 can-hover:group-hover:opacity-100 text-muted-foreground hover:text-destructive transition"
                    aria-label="Excluir"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            )}
            {notesOpenId === t.id && editingId !== t.id && (
              <div className="mt-2 ml-8 rounded-md bg-[color:var(--pink-bg)]/40 border border-[color:var(--pink-soft)]/40 p-2">
                <textarea
                  autoFocus
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  onBlur={() => saveNote(t)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      saveNote(t);
                      setNotesOpenId(null);
                    }
                  }}
                  placeholder="Detalhes, lista, links..."
                  rows={4}
                  className="w-full resize-y rounded-md border border-input bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[color:var(--pink)]/40"
                />
                <div className="flex items-center justify-between mt-1.5 text-xs text-muted-foreground">
                  <span>Salva ao sair do campo</span>
                  <button
                    onClick={() => {
                      saveNote(t);
                      setNotesOpenId(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-[color:var(--pink)] text-white px-2.5 py-1 text-xs"
                  >
                    <Check size={12} /> Fechar
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-4 space-y-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="Nova tarefa..."
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[color:var(--pink)]/40"
        />
        <div className="flex flex-wrap gap-2">
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="rounded-md border border-input bg-background px-2 py-2 text-sm"
          />
          <input
            type="number"
            min={0}
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            placeholder="min"
            title="Duração (minutos)"
            className="w-20 rounded-md border border-input bg-background px-2 py-2 text-sm"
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
            className="ml-auto inline-flex items-center justify-center gap-1 rounded-md bg-[color:var(--pink)] text-white px-3 py-2 text-sm font-medium hover:opacity-90 transition"
          >
            <Plus size={16} /> Adicionar
          </button>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
          <input
            type="checkbox"
            checked={recurring}
            onChange={(e) => setRecurring(e.target.checked)}
            className="accent-[color:var(--pink)]"
          />
          <Repeat size={12} /> Tarefa recorrente
        </label>

        {recurring && (
          <div className="rounded-md bg-[color:var(--pink-bg)]/60 p-3 grid sm:grid-cols-2 gap-2 text-xs">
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
