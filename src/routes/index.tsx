import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { TasksSection } from "@/components/sections/TasksSection";
import { HealthSection } from "@/components/sections/HealthSection";
import { FoodSection } from "@/components/sections/FoodSection";
import { BookPage } from "@/components/BookPage";
import { FinanceSection } from "@/components/sections/FinanceSection";
import { ReadingSection } from "@/components/sections/ReadingSection";
import { WaterSection } from "@/components/sections/WaterSection";

import {
  useDay,
  useSettings,
  useRecurring,
  useRecurringExercises,
  expandRecurringForDay,
  expandRecurringExercisesForDay,
  summarize,
  todayKey,
} from "@/lib/store";
import {
  Flame,
  Wallet,
  BookOpen,
  CheckCircle2,
  Droplet,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Hoje — Rotina" },
      {
        name: "description",
        content:
          "Seu dia em um só lugar: tarefas, exercícios, alimentação, finanças e leitura.",
      },
    ],
  }),
  component: TodayPage,
});

function shiftKey(key: string, delta: number): string {
  const d = new Date(key + "T00:00:00");
  d.setDate(d.getDate() + delta);
  return todayKey(d);
}

function TodayPage() {
  const [dateKey, setDateKeyRaw] = useState(() => todayKey());
  const [turn, setTurn] = useState<"next" | "prev" | null>(null);
  const setDateKey = (next: string | ((k: string) => string)) =>
    setDateKeyRaw((cur) => {
      const k = typeof next === "function" ? next(cur) : next;
      if (k !== cur) setTurn(k > cur ? "next" : "prev");
      return k;
    });
  const day = useDay(dateKey);
  const settings = useSettings();
  const recurring = useRecurring();
  const recurringEx = useRecurringExercises();

  const recurringTasks = expandRecurringForDay(dateKey, recurring, day);
  const recurringExercises = expandRecurringExercisesForDay(
    dateKey,
    recurringEx,
    day,
  );
  const allExercises = [...day.exercises, ...recurringExercises];
  const allTasks = [...day.tasks, ...recurringTasks];
  const work = allTasks.filter((t) => t.kind === "work");
  const personal = allTasks.filter((t) => t.kind === "personal");

  const sum = summarize({ ...day, exercises: allExercises });

  const today = new Date(dateKey + "T00:00:00");
  const isToday = dateKey === todayKey();
  const formatted = today.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <AppLayout>
      <BookPage
        pageKey={dateKey}
        direction={turn}
        onNext={() => setDateKey((k) => shiftKey(k, 1))}
        onPrev={() => setDateKey((k) => shiftKey(k, -1))}
      >
      <div className="max-w-5xl mx-auto px-5 md:px-10 py-8 md:py-12">
        <header className="mb-8 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--pink)] font-medium">
              {isToday ? "Hoje" : "Visão do dia"}
            </p>
            <h1 className="font-serif text-3xl md:text-5xl capitalize mt-2 leading-tight">
              {formatted}
            </h1>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setDateKey((k) => shiftKey(k, -1))}
              className="h-9 w-9 grid place-items-center rounded-full hover:bg-muted"
              aria-label="Dia anterior"
            >
              <ChevronLeft size={18} />
            </button>
            {!isToday && (
              <button
                onClick={() => setDateKey(todayKey())}
                className="text-xs px-3 py-1.5 rounded-full bg-[color:var(--pink-bg)] text-[color:var(--teal-deep)] hover:opacity-80"
              >
                Hoje
              </button>
            )}
            <button
              onClick={() => setDateKey((k) => shiftKey(k, 1))}
              className="h-9 w-9 grid place-items-center rounded-full hover:bg-muted"
              aria-label="Próximo dia"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </header>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-8">
          <Stat
            icon={<CheckCircle2 size={14} />}
            label="Tarefas"
            value={`${allTasks.filter((t) => t.done).length}/${allTasks.length}`}
            accent="var(--pink)"
          />
          <Stat
            icon={<Flame size={14} />}
            label="Calorias"
            value={sum.kcal}
            accent="var(--pink-soft)"
          />
          <Stat
            icon={<Wallet size={14} />}
            label="Gasto"
            value={`R$ ${sum.spent.toFixed(0)}`}
            accent="var(--teal-deep)"
          />
          <Stat
            icon={<BookOpen size={14} />}
            label="Páginas"
            value={sum.pages}
            accent="var(--teal)"
          />
          <Stat
            icon={<Droplet size={14} />}
            label="Água"
            value={`${(Math.round(sum.water * 10) / 10).toFixed(1)} / ${settings.waterGoal} L`}
            accent="var(--teal)"
          />
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          <TasksSection dateKey={dateKey} tasks={work} kind="work" />
          <TasksSection dateKey={dateKey} tasks={personal} kind="personal" />
          <HealthSection dateKey={dateKey} exercises={allExercises} />
          <FoodSection dateKey={dateKey} food={day.food} />
          <ReadingSection dateKey={dateKey} data={day} />
          <div className="grid gap-5 content-start">
            <FinanceSection dateKey={dateKey} expenses={day.expenses} />
            <WaterSection dateKey={dateKey} liters={day.water ?? 0} />
          </div>
        </div>
      </div>
      </BookPage>
    </AppLayout>
  );
}

function Stat({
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
    <div className="card-base p-4">
      <div
        className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-medium"
        style={{ color: accent }}
      >
        {icon}
        {label}
      </div>
      <p className="font-serif text-2xl mt-1 leading-none">{value}</p>
    </div>
  );
}
