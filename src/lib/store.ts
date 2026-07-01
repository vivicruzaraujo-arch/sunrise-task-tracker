import { useEffect, useState, useSyncExternalStore } from "react";

export type Priority = "Alta" | "Média" | "Baixa";
export type TaskKind = "work" | "personal";
export type RecurrenceFrequency = "daily" | "weekdays" | "weekly";
export interface Task {
  id: string;
  title: string;
  time?: string; // HH:MM
  duration?: number; // minutes
  priority: Priority;
  done: boolean;
  kind: TaskKind;
  recurringId?: string;
}
export interface RecurringTask {
  id: string;
  title: string;
  time?: string;
  duration?: number;
  priority: Priority;
  kind: TaskKind;
  frequency: RecurrenceFrequency;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD, undefined = nunca
}
export interface Exercise {
  id: string;
  title: string;
  time?: string; // "HH:MM-HH:MM" or "HH:MM"
  endTime?: string;
  kcal?: number;
  done: boolean;
  recurringId?: string;
}
export interface RecurringExercise {
  id: string;
  title: string;
  time?: string; // "HH:MM-HH:MM"
  kcal?: number;
  frequency: RecurrenceFrequency;
  startDate: string;
  endDate?: string;
}
export type MealKey = "breakfast" | "lunch" | "snack" | "dinner";
export interface FoodItem {
  id: string;
  meal: MealKey;
  name: string;
  kcal: number;
}
export type ExpenseCategory =
  | "Alimentação"
  | "Carro"
  | "Lazer"
  | "Saúde"
  | "Estudos"
  | "Fitness"
  | "Outros";
export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "Alimentação",
  "Carro",
  "Lazer",
  "Saúde",
  "Estudos",
  "Fitness",
  "Outros",
];
export interface Expense {
  id: string;
  desc: string;
  amount: number;
  category: ExpenseCategory;
}
export interface ReadingDay {
  pages: number;
}

export interface DayData {
  tasks: Task[];
  exercises: Exercise[];
  food: FoodItem[];
  expenses: Expense[];
  reading: ReadingDay;
  water: number;
  recurringDone: string[]; // recurring task ids marked done on this day
  recurringSkipped: string[]; // recurring task ids removed for this day only
  recurringExerciseDone: string[];
  recurringExerciseSkipped: string[];
}

export type WeekdayKey = "0" | "1" | "2" | "3" | "4" | "5" | "6";
export interface FixedExpense {
  id: string;
  desc: string;
  amount: number;
  category?: ExpenseCategory;
}
export interface Installment {
  id: string;
  desc: string;
  totalAmount: number;
  installments: number; // total parcelas
  startMonth: string; // YYYY-MM (mês da 1ª parcela)
  category?: ExpenseCategory;
}
export interface Settings {
  kcalGoal: number;
  pagesGoal: number;
  spendMax: number;
  waterGoal: number;
  readingTime: string;
  studyTime: string;
  workTime: string;
  workTimes: Partial<Record<WeekdayKey, string>>;
  currentBook: { title: string; page: number; total: number };
  income: number;
  saved: number;
  fixedExpenses: FixedExpense[];
  installments: Installment[];
}


export function workTimeFor(settings: Settings, dateKey: string): string {
  const dow = String(new Date(dateKey + "T00:00:00").getDay()) as WeekdayKey;
  return settings.workTimes?.[dow] ?? settings.workTime ?? "";
}

const STORAGE_KEY = "routine.v1";
const SETTINGS_KEY = "routine.settings.v1";

interface DB {
  days: Record<string, DayData>;
  recurring: RecurringTask[];
  recurringExercises: RecurringExercise[];
}

const EMPTY_DAY: DayData = {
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
const emptyDay = (): DayData => ({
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
});

const defaultSettings: Settings = {
  kcalGoal: 2000,
  pagesGoal: 20,
  spendMax: 100,
  waterGoal: 2.5,
  readingTime: "21:00-22:00",
  studyTime: "19:00-20:00",
  workTime: "09:00-18:00",
  workTimes: {},
  currentBook: { title: "Meu livro atual", page: 87, total: 320 },
  income: 0,
  saved: 0,
  fixedExpenses: [],
  installments: [],

};

function loadDB(): DB {
  const fallback: DB = { days: {}, recurring: [], recurringExercises: [] };
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DB>;
    return {
      days: parsed.days ?? {},
      recurring: parsed.recurring ?? [],
      recurringExercises: parsed.recurringExercises ?? [],
    };
  } catch {
    return fallback;
  }
}
function loadSettings(): Settings {
  if (typeof window === "undefined") return defaultSettings;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? { ...defaultSettings, ...JSON.parse(raw) } : defaultSettings;
  } catch {
    return defaultSettings;
  }
}

let db: DB = { days: {}, recurring: [], recurringExercises: [] };
let settings: Settings = defaultSettings;
let initialized = false;
const listeners = new Set<() => void>();

function ensureInit() {
  if (initialized || typeof window === "undefined") return;
  db = loadDB();
  settings = loadSettings();
  initialized = true;
}
function persist() {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}
function persistSettings() {
  if (typeof window === "undefined") return;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
function emit() {
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function todayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getDay(key: string): DayData {
  ensureInit();
  return db.days[key] ?? emptyDay();
}

function mutateDay(key: string, fn: (d: DayData) => void) {
  ensureInit();
  const current = db.days[key] ?? emptyDay();
  const next = JSON.parse(JSON.stringify(current)) as DayData;
  fn(next);
  db.days[key] = next;
  persist();
  emit();
}

export const actions = {
  addTask(key: string, t: Omit<Task, "id" | "done">) {
    mutateDay(key, (d) => {
      d.tasks.push({ ...t, id: crypto.randomUUID(), done: false });
    });
  },
  toggleTask(key: string, id: string) {
    mutateDay(key, (d) => {
      const t = d.tasks.find((x) => x.id === id);
      if (t) t.done = !t.done;
    });
  },
  removeTask(key: string, id: string) {
    mutateDay(key, (d) => {
      d.tasks = d.tasks.filter((x) => x.id !== id);
    });
  },
  updateTask(key: string, id: string, patch: Partial<Omit<Task, "id">>) {
    mutateDay(key, (d) => {
      const t = d.tasks.find((x) => x.id === id);
      if (t) Object.assign(t, patch);
    });
  },
  updateRecurring(id: string, patch: Partial<Omit<RecurringTask, "id">>) {
    ensureInit();
    const r = db.recurring.find((x) => x.id === id);
    if (r) {
      Object.assign(r, patch);
      persist();
      emit();
    }
  },
  updateExercise(key: string, id: string, patch: Partial<Omit<Exercise, "id">>) {
    mutateDay(key, (d) => {
      const e = d.exercises.find((x) => x.id === id);
      if (e) Object.assign(e, patch);
    });
  },
  updateRecurringExercise(id: string, patch: Partial<Omit<RecurringExercise, "id">>) {
    ensureInit();
    const r = db.recurringExercises.find((x) => x.id === id);
    if (r) {
      Object.assign(r, patch);
      persist();
      emit();
    }
  },
  addExercise(key: string, e: Omit<Exercise, "id" | "done">) {
    mutateDay(key, (d) => {
      d.exercises.push({ ...e, id: crypto.randomUUID(), done: false });
    });
  },
  toggleExercise(key: string, id: string) {
    mutateDay(key, (d) => {
      const e = d.exercises.find((x) => x.id === id);
      if (e) e.done = !e.done;
    });
  },
  removeExercise(key: string, id: string) {
    mutateDay(key, (d) => {
      d.exercises = d.exercises.filter((x) => x.id !== id);
    });
  },
  addFood(key: string, f: Omit<FoodItem, "id">) {
    mutateDay(key, (d) => {
      d.food.push({ ...f, id: crypto.randomUUID() });
    });
  },
  removeFood(key: string, id: string) {
    mutateDay(key, (d) => {
      d.food = d.food.filter((x) => x.id !== id);
    });
  },
  addExpense(key: string, e: Omit<Expense, "id">) {
    mutateDay(key, (d) => {
      d.expenses.push({ ...e, id: crypto.randomUUID() });
    });
  },
  removeExpense(key: string, id: string) {
    mutateDay(key, (d) => {
      d.expenses = d.expenses.filter((x) => x.id !== id);
    });
  },
  setPages(key: string, pages: number) {
    let delta = 0;
    mutateDay(key, (d) => {
      const newP = Math.max(0, pages);
      delta = newP - d.reading.pages;
      d.reading.pages = newP;
    });
    if (delta !== 0) {
      const book = settings.currentBook;
      const nextPage = Math.max(0, Math.min(book.total, book.page + delta));
      settings = { ...settings, currentBook: { ...book, page: nextPage } };
      persistSettings();
      emit();
    }
  },
  setWater(key: string, liters: number) {
    mutateDay(key, (d) => {
      d.water = Math.max(0, Math.round(liters * 100) / 100);
    });
  },
  updateSettings(patch: Partial<Settings>) {
    ensureInit();
    settings = { ...settings, ...patch };
    persistSettings();
    emit();
  },
  addRecurring(r: Omit<RecurringTask, "id">) {
    ensureInit();
    db.recurring.push({ ...r, id: crypto.randomUUID() });
    persist();
    emit();
  },
  removeRecurring(id: string) {
    ensureInit();
    db.recurring = db.recurring.filter((r) => r.id !== id);
    persist();
    emit();
  },
  toggleRecurringDone(key: string, recId: string) {
    mutateDay(key, (d) => {
      if (!d.recurringDone) d.recurringDone = [];
      const i = d.recurringDone.indexOf(recId);
      if (i >= 0) d.recurringDone.splice(i, 1);
      else d.recurringDone.push(recId);
    });
  },
  skipRecurringForDay(key: string, recId: string) {
    mutateDay(key, (d) => {
      if (!d.recurringSkipped) d.recurringSkipped = [];
      if (!d.recurringSkipped.includes(recId)) d.recurringSkipped.push(recId);
      if (d.recurringDone)
        d.recurringDone = d.recurringDone.filter((id) => id !== recId);
    });
  },
  addRecurringExercise(r: Omit<RecurringExercise, "id">) {
    ensureInit();
    db.recurringExercises.push({ ...r, id: crypto.randomUUID() });
    persist();
    emit();
  },
  removeRecurringExercise(id: string) {
    ensureInit();
    db.recurringExercises = db.recurringExercises.filter((r) => r.id !== id);
    persist();
    emit();
  },
  toggleRecurringExerciseDone(key: string, recId: string) {
    mutateDay(key, (d) => {
      if (!d.recurringExerciseDone) d.recurringExerciseDone = [];
      const i = d.recurringExerciseDone.indexOf(recId);
      if (i >= 0) d.recurringExerciseDone.splice(i, 1);
      else d.recurringExerciseDone.push(recId);
    });
  },
  skipRecurringExerciseForDay(key: string, recId: string) {
    mutateDay(key, (d) => {
      if (!d.recurringExerciseSkipped) d.recurringExerciseSkipped = [];
      if (!d.recurringExerciseSkipped.includes(recId))
        d.recurringExerciseSkipped.push(recId);
      if (d.recurringExerciseDone)
        d.recurringExerciseDone = d.recurringExerciseDone.filter(
          (id) => id !== recId,
        );
    });
  },
};

const EMPTY_RECURRING: RecurringTask[] = [];
const EMPTY_RECURRING_EX: RecurringExercise[] = [];

export function useRecurring(): RecurringTask[] {
  return useSyncExternalStore(
    subscribe,
    () => {
      ensureInit();
      return db.recurring;
    },
    () => EMPTY_RECURRING,
  );
}

export function useRecurringExercises(): RecurringExercise[] {
  return useSyncExternalStore(
    subscribe,
    () => {
      ensureInit();
      return db.recurringExercises;
    },
    () => EMPTY_RECURRING_EX,
  );
}

function parseDateKey(key: string): Date {
  return new Date(key + "T00:00:00");
}

interface RecurrenceLike {
  startDate: string;
  endDate?: string;
  frequency: RecurrenceFrequency;
}

export function recurringAppliesOn(r: RecurrenceLike, dateKey: string): boolean {
  if (dateKey < r.startDate) return false;
  if (r.endDate && dateKey > r.endDate) return false;
  const dow = parseDateKey(dateKey).getDay(); // 0=dom .. 6=sáb
  switch (r.frequency) {
    case "daily":
      return true;
    case "weekdays":
      return dow >= 1 && dow <= 5;
    case "weekly":
      return dow === parseDateKey(r.startDate).getDay();
  }
}

export function expandRecurringForDay(
  dateKey: string,
  recurring: RecurringTask[],
  day: DayData,
): Task[] {
  const done = day.recurringDone ?? [];
  const skipped = day.recurringSkipped ?? [];
  return recurring
    .filter((r) => !skipped.includes(r.id) && recurringAppliesOn(r, dateKey))
    .map<Task>((r) => ({
      id: `rec:${r.id}:${dateKey}`,
      title: r.title,
      time: r.time,
      duration: r.duration,
      priority: r.priority,
      kind: r.kind,
      done: done.includes(r.id),
      recurringId: r.id,
    }));
}

export function expandRecurringExercisesForDay(
  dateKey: string,
  recurring: RecurringExercise[],
  day: DayData,
): Exercise[] {
  const done = day.recurringExerciseDone ?? [];
  const skipped = day.recurringExerciseSkipped ?? [];
  return recurring
    .filter((r) => !skipped.includes(r.id) && recurringAppliesOn(r, dateKey))
    .map<Exercise>((r) => ({
      id: `rec-ex:${r.id}:${dateKey}`,
      title: r.title,
      time: r.time,
      kcal: r.kcal,
      done: done.includes(r.id),
      recurringId: r.id,
    }));
}

const EMPTY_DAYS: Record<string, DayData> = {};

export function useDay(key: string): DayData {
  return useSyncExternalStore(
    subscribe,
    () => {
      ensureInit();
      return db.days[key] ?? EMPTY_DAY;
    },
    () => EMPTY_DAY,
  );
}

export function useAllDays(): Record<string, DayData> {
  return useSyncExternalStore(
    subscribe,
    () => {
      ensureInit();
      return db.days;
    },
    () => EMPTY_DAYS,
  );
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    subscribe,
    () => {
      ensureInit();
      return settings;
    },
    () => defaultSettings,
  );
}

export function useToday(): string {
  const [key, setKey] = useState(() => todayKey());
  useEffect(() => {
    const id = setInterval(() => {
      const k = todayKey();
      setKey((prev) => (prev !== k ? k : prev));
    }, 60_000);
    return () => clearInterval(id);
  }, []);
  return key;
}

export function summarize(d: DayData) {
  return {
    tasksDone: d.tasks.filter((t) => t.done).length,
    tasksTotal: d.tasks.length,
    kcal: d.food.reduce((s, f) => s + (Number(f.kcal) || 0), 0),
    spent: d.expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0),
    pages: d.reading.pages,
    water: d.water ?? 0,
    exercisesDone: d.exercises.filter((e) => e.done).length,
    exercisesTotal: d.exercises.length,
  };
}
