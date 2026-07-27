import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Flame,
  Wallet,
  BookOpen,
  Dumbbell,
  Droplet,
  TrendingUp,
  TrendingDown,
  ListTodo,
  Plus,
  X,
  CalendarPlus,
} from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import {
  useAllDays,
  useSettings,
  useBacklog,
  actions,
  todayKey,
  type DayData,
  type Priority,
  type TaskKind,
} from "@/lib/store";

const BASAL_KCAL = 1250;
const NEAT_KCAL = 200;

export const Route = createFileRoute("/semana")({
  head: () => ({
    meta: [
      { title: "Semana — Rotina" },
      {
        name: "description",
        content: "Resumo semanal de tarefas, calorias, finanças, leitura, exercícios e água.",
      },
    ],
  }),
  component: WeekPage,
});

const WEEKDAYS_SHORT = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

function startOfWeek(d: Date): Date {
  // Monday-based week
  const date = new Date(d);
  date.setHours(0, 0, 0, 0);
  const day = date.getDay(); // 0 sun .. 6 sat
  const diff = (day === 0 ? -6 : 1 - day);
  date.setDate(date.getDate() + diff);
  return date;
}

function fmtKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseMinutes(time?: string): number {
  if (!time || !time.includes("-")) return 0;
  const [a, b] = time.split("-");
  const [ah, am] = a.split(":").map(Number);
  const [bh, bm] = b.split(":").map(Number);
  if ([ah, am, bh, bm].some((n) => Number.isNaN(n))) return 0;
  const diff = bh * 60 + bm - (ah * 60 + am);
  return Math.max(0, diff);
}

function WeekPage() {
  const days = useAllDays();
  const settings = useSettings();

  const week = useMemo(() => {
    const start = startOfWeek(new Date(todayKey() + "T00:00:00"));
    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      const key = fmtKey(date);
      const data: DayData = days[key] ?? {
        tasks: [],
        exercises: [],
        food: [],
        expenses: [],
        reading: { pages: 0 },
        water: 0,
        recurringDone: [],
        recurringSkipped: [],
        recurringExerciseDone: [],
        recurringExerciseSkipped: [],
      };
      return { key, date, label: WEEKDAYS_SHORT[i], data };
    });
  }, [days]);

  // Tasks
  const tasksDone = week.map((d) => d.data.tasks.filter((t) => t.done).length);
  const totalTasksDone = tasksDone.reduce((s, n) => s + n, 0);
  const maxTasks = Math.max(1, ...tasksDone);

  // Calorie balance
  const calories = week.map((d) => {
    const consumed = d.data.food.reduce((s, f) => s + (Number(f.kcal) || 0), 0);
    const burnedFromExercise = d.data.exercises.reduce(
      (s, e) => s + (Number(e.kcal) || 0),
      0,
    );
    const burned = BASAL_KCAL + NEAT_KCAL + burnedFromExercise;
    return { consumed, burned, delta: consumed - burned };
  });
  const totalDelta = calories.reduce((s, c) => s + c.delta, 0);
  const maxAbsDelta = Math.max(1, ...calories.map((c) => Math.abs(c.delta)));

  // Finances
  const expensesByCat = new Map<string, number>();
  let totalSpent = 0;
  for (const d of week) {
    for (const e of d.data.expenses) {
      const amt = Number(e.amount) || 0;
      totalSpent += amt;
      expensesByCat.set(e.category, (expensesByCat.get(e.category) ?? 0) + amt);
    }
  }
  const catEntries = Array.from(expensesByCat.entries()).sort((a, b) => b[1] - a[1]);
  const maxCat = Math.max(1, ...catEntries.map(([, v]) => v));

  // Reading
  const pagesByDay = week.map((d) => d.data.reading?.pages ?? 0);
  const totalPages = pagesByDay.reduce((s, n) => s + n, 0);
  const maxPages = Math.max(1, ...pagesByDay);

  // Exercises
  let totalMinutes = 0;
  const freq = new Map<string, number>();
  for (const d of week) {
    for (const ex of d.data.exercises) {
      totalMinutes += parseMinutes(ex.time);
      freq.set(ex.title, (freq.get(ex.title) ?? 0) + 1);
    }
  }
  const freqEntries = Array.from(freq.entries()).sort((a, b) => b[1] - a[1]);

  // Water
  const waterByDay = week.map((d) => d.data.water ?? 0);
  const avgWater = waterByDay.reduce((s, n) => s + n, 0) / 7;
  const goal = settings.waterGoal || 2.5;
  const daysMetGoal = waterByDay.filter((n) => n >= goal).length;

  const start = week[0].date;
  const end = week[6].date;
  const rangeLabel = `${start.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
  })} – ${end.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}`;

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto px-5 md:px-10 py-8 md:py-12">
        <header className="mb-8">
          <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--pink)] font-medium">
            Resumo semanal
          </p>
          <h1 className="font-serif text-3xl md:text-5xl mt-2 leading-tight">
            Sua semana
          </h1>
          <p className="text-sm text-muted-foreground mt-2">{rangeLabel}</p>
        </header>

        <div className="mb-5">
          <TodoCard />
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          {/* TAREFAS */}
          <Card accent="pink" icon={<CheckCircle2 size={18} className="text-[color:var(--pink)]" />} title="Tarefas">
            <BigStat value={totalTasksDone} label="concluídas na semana" color="var(--pink)" />
            <div className="mt-5 flex items-end gap-2 h-32">
              {week.map((d, i) => {
                const v = tasksDone[i];
                const h = (v / maxTasks) * 100;
                return (
                  <DayBar
                    key={d.key}
                    label={d.label}
                    valueLabel={String(v)}
                    heightPct={h}
                    color="var(--pink)"
                  />
                );
              })}
            </div>
          </Card>

          {/* CALORIAS */}
          <Card
            accent="pink-soft"
            icon={<Flame size={18} className="text-[color:var(--pink-soft)]" />}
            title="Balanço de calorias"
          >
            <div className="flex items-baseline justify-between">
              <BigStat
                value={`${totalDelta > 0 ? "+" : ""}${totalDelta}`}
                label="delta da semana (kcal)"
                color={totalDelta >= 0 ? "var(--pink)" : "var(--teal)"}
              />
              <span className="text-[11px] text-muted-foreground">
                Basal {BASAL_KCAL} + NEAT {NEAT_KCAL} kcal/dia
              </span>
            </div>
            <ul className="mt-4 space-y-1.5">
              {calories.map((c, i) => {
                const positive = c.delta >= 0;
                const widthPct = (Math.abs(c.delta) / maxAbsDelta) * 50;
                return (
                  <li key={week[i].key} className="grid grid-cols-[34px_1fr_70px] items-center gap-2 text-xs">
                    <span className="text-muted-foreground font-medium">
                      {week[i].label}
                    </span>
                    <div className="relative h-3 bg-muted rounded-full overflow-hidden">
                      <div className="absolute left-1/2 top-0 bottom-0 w-px bg-border" />
                      <div
                        className="absolute top-0 bottom-0 transition-all"
                        style={{
                          width: `${widthPct}%`,
                          [positive ? "left" : "right"]: "50%",
                          background: positive ? "var(--pink)" : "var(--teal)",
                        }}
                      />
                    </div>
                    <span
                      className="text-right font-medium tabular-nums inline-flex items-center justify-end gap-1"
                      style={{ color: positive ? "var(--pink)" : "var(--teal-deep)" }}
                    >
                      {positive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                      {positive ? "+" : ""}
                      {c.delta}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>

          {/* FINANÇAS */}
          <Card
            accent="teal-deep"
            icon={<Wallet size={18} className="text-[color:var(--teal-deep)]" />}
            title="Finanças"
          >
            <BigStat
              value={`R$ ${totalSpent.toFixed(2)}`}
              label="gastos na semana"
              color="var(--teal-deep)"
            />
            <ul className="mt-5 space-y-2.5">
              {catEntries.length === 0 && (
                <li className="text-sm text-muted-foreground">Sem gastos registrados.</li>
              )}
              {catEntries.map(([cat, val]) => {
                const pct = (val / maxCat) * 100;
                const share = totalSpent ? (val / totalSpent) * 100 : 0;
                return (
                  <li key={cat}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium">{cat}</span>
                      <span className="text-muted-foreground">
                        R$ {val.toFixed(2)} · {share.toFixed(0)}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, background: "var(--teal-deep)" }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>

          {/* LEITURA */}
          <Card
            accent="teal"
            icon={<BookOpen size={18} className="text-[color:var(--teal)]" />}
            title="Leitura"
          >
            <BigStat
              value={totalPages}
              label="páginas lidas"
              color="var(--teal)"
            />
            <div className="mt-5 flex items-end gap-2 h-32">
              {week.map((d, i) => {
                const v = pagesByDay[i];
                const h = (v / maxPages) * 100;
                return (
                  <DayBar
                    key={d.key}
                    label={d.label}
                    valueLabel={String(v)}
                    heightPct={h}
                    color="var(--teal)"
                  />
                );
              })}
            </div>
          </Card>

          {/* EXERCÍCIOS */}
          <Card
            accent="teal"
            icon={<Dumbbell size={18} className="text-[color:var(--teal)]" />}
            title="Exercícios"
          >
            <BigStat
              value={`${totalMinutes} min`}
              label="de treino na semana"
              color="var(--teal-deep)"
            />
            <ul className="mt-5 space-y-2">
              {freqEntries.length === 0 && (
                <li className="text-sm text-muted-foreground">Nenhum treino registrado.</li>
              )}
              {freqEntries.map(([name, count]) => (
                <li
                  key={name}
                  className="flex items-center justify-between text-sm border-b border-border/60 pb-1.5 last:border-0"
                >
                  <span>{name}</span>
                  <span className="text-xs font-medium text-[color:var(--teal-deep)] bg-[color:var(--teal-soft)] px-2 py-0.5 rounded-full">
                    {count}x
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          {/* ÁGUA */}
          <Card
            accent="teal"
            icon={<Droplet size={18} className="text-[color:var(--teal)]" />}
            title="Água"
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-[color:var(--teal-soft)]/60 p-4">
                <p className="text-[10px] uppercase tracking-wider text-[color:var(--teal-deep)]/80 font-medium">
                  Média / dia
                </p>
                <p className="font-serif text-3xl mt-1 text-[color:var(--teal-deep)]">
                  {avgWater.toFixed(1)}<span className="text-base text-muted-foreground ml-1">L</span>
                </p>
                <p className="text-[11px] text-muted-foreground">por dia</p>
              </div>
              <div className="rounded-lg bg-[color:var(--pink-bg)] p-4">
                <p className="text-[10px] uppercase tracking-wider text-[color:var(--pink)] font-medium">
                  Meta atingida
                </p>
                <p className="font-serif text-3xl mt-1">
                  {daysMetGoal}<span className="text-base text-muted-foreground">/7</span>
                </p>
                <p className="text-[11px] text-muted-foreground">dias ≥ {goal.toFixed(1)} L</p>
              </div>
            </div>
            <div className="mt-4 flex items-end gap-2 h-20">
              {waterByDay.map((v, i) => {
                const h = (v / Math.max(goal, ...waterByDay, 1)) * 100;
                const met = v >= goal;
                return (
                  <DayBar
                    key={week[i].key}
                    label={week[i].label}
                    valueLabel={String(v)}
                    heightPct={h}
                    color={met ? "var(--teal)" : "var(--teal-soft)"}
                  />
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
}

function Card({
  title,
  icon,
  accent,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  accent: "pink" | "pink-soft" | "teal" | "teal-deep";
  children: React.ReactNode;
}) {
  const borderClass = {
    pink: "border-l-pink",
    "pink-soft": "border-l-pink-soft",
    teal: "border-l-teal",
    "teal-deep": "border-l-teal-deep",
  }[accent];
  return (
    <section className={`card-base ${borderClass} p-5 md:p-6`}>
      <header className="flex items-center gap-2 mb-4">
        {icon}
        <h2 className="font-serif text-xl md:text-2xl">{title}</h2>
      </header>
      {children}
    </section>
  );
}

function BigStat({
  value,
  label,
  color,
}: {
  value: React.ReactNode;
  label: string;
  color: string;
}) {
  return (
    <div>
      <p className="font-serif text-4xl leading-none" style={{ color }}>
        {value}
      </p>
      <p className="text-xs uppercase tracking-wide text-muted-foreground mt-2">
        {label}
      </p>
    </div>
  );
}

function DayBar({
  label,
  valueLabel,
  heightPct,
  color,
}: {
  label: string;
  valueLabel: string;
  heightPct: number;
  color: string;
}) {
  return (
    <div className="flex-1 flex flex-col items-center gap-1 h-full">
      <div className="flex-1 w-full flex items-end">
        <div
          className="w-full rounded-t-md transition-all duration-500 min-h-[2px]"
          style={{
            height: `${Math.max(2, heightPct)}%`,
            background: color,
          }}
          title={valueLabel}
        />
      </div>
      <span className="text-[10px] text-muted-foreground font-medium">{label}</span>
    </div>
  );
}
