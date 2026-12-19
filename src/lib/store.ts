import { useEffect, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

// ============================================================================
// TYPES (public API — unchanged from previous localStorage version)
// ============================================================================

export type Priority = "Alta" | "Média" | "Baixa";
export type TaskKind = "work" | "personal";
export type RecurrenceFrequency = "daily" | "weekdays" | "weekly";

export interface Task {
  id: string;
  title: string;
  time?: string;
  duration?: number;
  priority: Priority;
  done: boolean;
  kind: TaskKind;
  notes?: string;
  recurringId?: string;
}
export interface RecurringTask {
  id: string;
  title: string;
  time?: string;
  duration?: number;
  priority: Priority;
  kind: TaskKind;
  notes?: string;
  frequency: RecurrenceFrequency;
  startDate: string;
  endDate?: string;
}
export interface Exercise {
  id: string;
  title: string;
  time?: string;
  endTime?: string;
  kcal?: number;
  done: boolean;
  recurringId?: string;
}
export interface RecurringExercise {
  id: string;
  title: string;
  time?: string;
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
// Categorias padrão + as criadas pela pessoa (ver categories.ts).
export type ExpenseCategory = string;
export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "Alimentação",
  "Carro",
  "Lazer",
  "Saúde",
  "Estudos",
  "Fitness",
  "Beleza",
  "Casa",
  "Família",
  "Obra",
  "Outros",
];
export type PaymentMethod = "pix" | "credito" | "debito" | "vale" | "dinheiro";
export const PAYMENT_METHODS: { key: PaymentMethod; label: string }[] = [
  { key: "pix", label: "Pix" },
  { key: "credito", label: "Crédito" },
  { key: "debito", label: "Débito" },
  { key: "vale", label: "Voucher (Caju)" },
  { key: "dinheiro", label: "Dinheiro" },
];
export function paymentLabel(m?: PaymentMethod) {
  return PAYMENT_METHODS.find((p) => p.key === m)?.label;
}
export interface Expense {
  id: string;
  desc: string;
  amount: number;
  category: ExpenseCategory;
  method?: PaymentMethod;
  note?: string;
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
  recurringDone: string[];
  recurringSkipped: string[];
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
  installments: number; // parcelas que ainda faltam (a partir de startMonth)
  startMonth: string; // YYYY-MM, primeira parcela que falta
  category?: ExpenseCategory;
  inicio?: string; // YYYY-MM, mês em que a compra começou
  parcelasTotal?: number; // total de parcelas da compra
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

export interface BacklogTask {
  id: string;
  title: string;
  priority: Priority;
  notes?: string;
}

export function workTimeFor(settings: Settings, dateKey: string): string {
  const dow = String(new Date(dateKey + "T00:00:00").getDay()) as WeekdayKey;
  return settings.workTimes?.[dow] ?? settings.workTime ?? "";
}

// ============================================================================
// STATE
// ============================================================================

interface DB {
  days: Record<string, DayData>;
  recurring: RecurringTask[];
  recurringExercises: RecurringExercise[];
  backlog: BacklogTask[];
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
  currentBook: { title: "Meu livro atual", page: 0, total: 300 },
  income: 0,
  saved: 0,
  fixedExpenses: [],
  installments: [],
};

let db: DB = { days: {}, recurring: [], recurringExercises: [], backlog: [] };
let settings: Settings = defaultSettings;
let currentUserId: string | null = null;
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

// ============================================================================
// HELPERS
// ============================================================================

export function todayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function currentMonthYear() {
  const d = new Date();
  return { mes: d.getMonth() + 1, ano: d.getFullYear() };
}

function ensureDay(key: string): DayData {
  if (!db.days[key]) db.days[key] = emptyDay();
  return db.days[key];
}

function stripSeconds(t: string | null | undefined): string | undefined {
  if (!t) return undefined;
  return t.length >= 5 ? t.slice(0, 5) : t;
}
function normalizeTime(t: string | undefined): string | undefined {
  if (!t) return undefined;
  return t.length === 5 ? `${t}:00` : t;
}
function toRangeTime(inicio?: string | null, fim?: string | null): string | undefined {
  const s = stripSeconds(inicio);
  const e = stripSeconds(fim);
  if (s && e) return `${s}-${e}`;
  if (s) return s;
  return undefined;
}
function parseRangeTime(range?: string): { inicio: string | null; fim: string | null } {
  if (!range) return { inicio: null, fim: null };
  const [s, e] = range.split("-");
  return { inicio: normalizeTime(s?.trim()) ?? null, fim: normalizeTime(e?.trim()) ?? null };
}

// ============================================================================
// HYDRATE
// ============================================================================

async function hydrate(userId: string) {
  const nextDb: DB = { days: {}, recurring: [], recurringExercises: [], backlog: [] };
  const nextSettings: Settings = { ...defaultSettings };

  try {
    const [
      cfg,
      recTasks,
      recEx,
      tasks,
      treinos,
      refeicoes,
      agua,
      leitura,
      gastos,
      gastosFixos,
      parceladas,
      financasMes,
      backlog,
    ] = await Promise.all([
      supabase.from("configuracoes").select("*").eq("user_id", userId).maybeSingle(),
      supabase.from("tarefas_recorrentes").select("*").eq("user_id", userId),
      supabase.from("treinos_recorrentes").select("*").eq("user_id", userId),
      supabase.from("tarefas").select("*").eq("user_id", userId),
      supabase.from("treinos").select("*").eq("user_id", userId),
      supabase.from("refeicoes").select("*").eq("user_id", userId),
      supabase.from("agua").select("*").eq("user_id", userId),
      supabase.from("leitura").select("*").eq("user_id", userId),
      supabase.from("gastos").select("*").eq("user_id", userId),
      supabase.from("gastos_fixos").select("*").eq("user_id", userId),
      supabase.from("compras_parceladas").select("*").eq("user_id", userId),
      supabase
        .from("financas_mes")
        .select("*")
        .eq("user_id", userId)
        .eq("mes", currentMonthYear().mes)
        .eq("ano", currentMonthYear().ano)
        .maybeSingle(),
      (supabase.from as never as (t: string) => { select: (c: string) => { eq: (col: string, v: string) => Promise<{ data: Array<{ id: string; titulo: string; prioridade: string; notas: string | null }> | null }> } })("tarefas_backlog").select("*").eq("user_id", userId),
    ]);

    // ----- settings from configuracoes -----
    if (cfg.data) {
      const c = cfg.data;
      nextSettings.kcalGoal = c.meta_calorias ?? defaultSettings.kcalGoal;
      nextSettings.pagesGoal = c.meta_paginas ?? defaultSettings.pagesGoal;
      nextSettings.spendMax = Number(c.spend_max) || defaultSettings.spendMax;
      nextSettings.waterGoal = Number(c.meta_agua) || defaultSettings.waterGoal;
      nextSettings.readingTime = c.reading_time ?? defaultSettings.readingTime;
      nextSettings.studyTime = c.study_time ?? defaultSettings.studyTime;
      nextSettings.workTime = c.work_time ?? defaultSettings.workTime;
      nextSettings.workTimes =
        (c.work_times as Settings["workTimes"]) ?? {};
      nextSettings.currentBook =
        (c.current_book as Settings["currentBook"]) ?? defaultSettings.currentBook;
    }

    if (financasMes.data) {
      nextSettings.income = Number(financasMes.data.salario) || 0;
      nextSettings.saved = Number(financasMes.data.guardado) || 0;
    }

    nextSettings.fixedExpenses = (gastosFixos.data ?? []).map((f) => ({
      id: f.id,
      desc: f.descricao,
      amount: Number(f.valor),
      category: (f.categoria as ExpenseCategory) ?? undefined,
    }));

    nextSettings.installments = (parceladas.data ?? []).map((p) => {
      const extra = p as { inicio_compra?: string | null; parcelas_total?: number | null };
      return {
        id: p.id,
        desc: p.descricao,
        totalAmount: Number(p.valor_total),
        installments: p.total_parcelas,
        startMonth: p.data_inicio.slice(0, 7),
        category: (p.categoria as ExpenseCategory) ?? undefined,
        inicio: extra.inicio_compra ? String(extra.inicio_compra).slice(0, 7) : undefined,
        parcelasTotal: extra.parcelas_total ?? undefined,
      };
    });

    // ----- recurring tasks -----
    nextDb.recurring = (recTasks.data ?? []).map((r) => ({
      id: r.id,
      title: r.titulo,
      time: stripSeconds(r.horario),
      duration: r.duracao_min ?? undefined,
      priority: r.prioridade as Priority,
      kind: r.tipo === "trabalho" ? "work" : "personal",
      notes: (r as { notas?: string | null }).notas ?? undefined,
      frequency: r.frequencia as RecurrenceFrequency,
      startDate: r.data_inicio,
      endDate: r.data_fim ?? undefined,
    }));

    // build per-day recurringDone/Skipped from arrays on recurring rows
    for (const r of recTasks.data ?? []) {
      for (const dk of r.done_dates ?? []) {
        ensureDay(dk).recurringDone.push(r.id);
      }
      for (const dk of r.skipped_dates ?? []) {
        ensureDay(dk).recurringSkipped.push(r.id);
      }
    }

    // ----- recurring exercises -----
    nextDb.backlog = (backlog?.data ?? []).map((b) => ({
      id: b.id,
      title: b.titulo,
      priority: b.prioridade as Priority,
      notes: b.notas ?? undefined,
    }));

    nextDb.recurringExercises = (recEx.data ?? []).map((r) => ({
      id: r.id,
      title: r.modalidade,
      time: toRangeTime(r.horario_inicio, r.horario_fim),
      kcal: r.calorias_gastas ?? undefined,
      frequency: r.frequencia as RecurrenceFrequency,
      startDate: r.data_inicio,
      endDate: r.data_fim ?? undefined,
    }));
    for (const r of recEx.data ?? []) {
      for (const dk of r.done_dates ?? []) {
        ensureDay(dk).recurringExerciseDone.push(r.id);
      }
      for (const dk of r.skipped_dates ?? []) {
        ensureDay(dk).recurringExerciseSkipped.push(r.id);
      }
    }

    // ----- day rows -----
    // helper to mutate nextDb.days
    const dEnsure = (key: string): DayData => {
      if (!nextDb.days[key]) nextDb.days[key] = emptyDay();
      return nextDb.days[key];
    };
    // move recurring maps from ensureDay above into nextDb (they wrote to db.days above)
    for (const [k, v] of Object.entries(db.days)) {
      dEnsure(k).recurringDone = v.recurringDone;
      dEnsure(k).recurringSkipped = v.recurringSkipped;
      dEnsure(k).recurringExerciseDone = v.recurringExerciseDone;
      dEnsure(k).recurringExerciseSkipped = v.recurringExerciseSkipped;
    }

    for (const t of tasks.data ?? []) {
      dEnsure(t.data).tasks.push({
        id: t.id,
        title: t.titulo,
        time: stripSeconds(t.horario),
        duration: t.duracao_min ?? undefined,
        priority: t.prioridade as Priority,
        done: t.concluida,
        kind: t.tipo === "trabalho" ? "work" : "personal",
        notes: (t as { notas?: string | null }).notas ?? undefined,
      });
    }
    for (const e of treinos.data ?? []) {
      dEnsure(e.data).exercises.push({
        id: e.id,
        title: e.modalidade,
        time: toRangeTime(e.horario_inicio, e.horario_fim),
        endTime: stripSeconds(e.horario_fim),
        kcal: e.calorias_gastas ?? undefined,
        done: e.concluido,
      });
    }
    const mealMap: Record<string, MealKey> = {
      cafe: "breakfast",
      almoco: "lunch",
      lanche: "snack",
      jantar: "dinner",
    };
    for (const f of refeicoes.data ?? []) {
      dEnsure(f.data).food.push({
        id: f.id,
        meal: mealMap[f.tipo] ?? "snack",
        name: f.alimento,
        kcal: f.calorias,
      });
    }
    for (const g of gastos.data ?? []) {
      dEnsure(g.data).expenses.push({
        id: g.id,
        desc: g.descricao,
        amount: Number(g.valor),
        category: (g.categoria as ExpenseCategory) ?? "Outros",
        method: ((g as { forma_pagamento?: string | null }).forma_pagamento ?? undefined) as
          | PaymentMethod
          | undefined,
        note: (g as { observacao?: string | null }).observacao || undefined,
      });
    }
    for (const a of agua.data ?? []) {
      dEnsure(a.data).water = Number(a.litros);
    }
    for (const l of leitura.data ?? []) {
      dEnsure(l.data).reading.pages = l.paginas_lidas ?? 0;
    }
  } catch (err) {
    console.error("hydrate error", err);
    toast.error("Erro ao carregar seus dados");
  }

  db = nextDb;
  settings = nextSettings;
  hydrated = true;
  emit();
}

// ============================================================================
// AUTH LIFECYCLE
// ============================================================================

if (typeof window !== "undefined") {
  supabase.auth.getSession().then(({ data }) => {
    const u = data.session?.user;
    if (u) {
      currentUserId = u.id;
      hydrate(u.id);
    } else {
      hydrated = false;
      emit();
    }
  });

  supabase.auth.onAuthStateChange((event, session) => {
    const u = session?.user ?? null;
    if (event === "SIGNED_OUT" || !u) {
      currentUserId = null;
      hydrated = false;
      db = { days: {}, recurring: [], recurringExercises: [], backlog: [] };
      settings = defaultSettings;
      emit();
      return;
    }
    if (u.id !== currentUserId) {
      currentUserId = u.id;
      hydrated = false;
      db = { days: {}, recurring: [], recurringExercises: [], backlog: [] };
      emit();
      hydrate(u.id);
    }
  });
}

// ============================================================================
// PERSIST HELPERS
// ============================================================================

function uid(): string | null {
  return currentUserId;
}

function toastErr(context: string, err: unknown) {
  console.error(context, err);
  const m = err instanceof Error ? err.message : String(err);
  toast.error(`${context}: ${m}`);
}

// Mutations happen in place for simplicity; afterwards we rebuild the object
// graph with fresh references so useSyncExternalStore detects the change.
function refreshRefs() {
  const days: Record<string, DayData> = {};
  for (const [k, d] of Object.entries(db.days)) {
    days[k] = {
      ...d,
      tasks: d.tasks.map((t) => ({ ...t })),
      exercises: d.exercises.map((e) => ({ ...e })),
      food: d.food.map((f) => ({ ...f })),
      expenses: d.expenses.map((e) => ({ ...e })),
      reading: { ...d.reading },
      recurringDone: [...d.recurringDone],
      recurringSkipped: [...d.recurringSkipped],
      recurringExerciseDone: [...d.recurringExerciseDone],
      recurringExerciseSkipped: [...d.recurringExerciseSkipped],
    };
  }
  db = {
    days,
    recurring: db.recurring.map((r) => ({ ...r })),
    recurringExercises: db.recurringExercises.map((r) => ({ ...r })),
    backlog: db.backlog.map((b) => ({ ...b })),
  };
  settings = {
    ...settings,
    fixedExpenses: settings.fixedExpenses.map((f) => ({ ...f })),
    installments: settings.installments.map((i) => ({ ...i })),
    currentBook: { ...settings.currentBook },
    workTimes: { ...settings.workTimes },
  };
}

function mutateLocal(fn: () => void) {
  fn();
  refreshRefs();
  emit();
}


// upsert helper for day-scoped scalar tables (agua, leitura)
async function upsertAgua(key: string, litros: number) {
  const u = uid();
  if (!u) return;
  const { error } = await supabase
    .from("agua")
    .upsert({ user_id: u, data: key, litros }, { onConflict: "user_id,data" });
  if (error) toastErr("Água", error);
}
async function upsertLeitura(key: string, paginas: number) {
  const u = uid();
  if (!u) return;
  const { error } = await supabase
    .from("leitura")
    .upsert(
      { user_id: u, data: key, paginas_lidas: paginas },
      { onConflict: "user_id,data" },
    );
  if (error) toastErr("Leitura", error);
}

async function persistCurrentBook(book: Settings["currentBook"]) {
  const u = uid();
  if (!u) return;
  const { error } = await supabase
    .from("configuracoes")
    .upsert({ user_id: u, current_book: book } as unknown as Database["public"]["Tables"]["configuracoes"]["Insert"]);
  if (error) toastErr("Configurações", error);
}

// ============================================================================
// ACTIONS
// ============================================================================

/**
 * Grava um gasto. Se a coluna forma_pagamento ainda não existir no banco
 * (migration não aplicada), grava sem ela para nada se perder.
 */
async function insertGasto(row: {
  id: string;
  user_id: string;
  descricao: string;
  valor: number;
  categoria: string;
  data: string;
  forma_pagamento?: PaymentMethod;
}) {
  const first = await supabase.from("gastos").insert(row as never);
  if (first.error && row.forma_pagamento && /forma_pagamento/i.test(first.error.message)) {
    const { forma_pagamento: _omit, ...rest } = row;
    return supabase.from("gastos").insert(rest);
  }
  return first;
}

export const actions = {
  // ---------- Tasks ----------
  addTask(key: string, t: Omit<Task, "id" | "done">) {
    const u = uid();
    if (!u) return;
    const id = crypto.randomUUID();
    mutateLocal(() => {
      ensureDay(key).tasks.push({ ...t, id, done: false });
    });
    supabase
      .from("tarefas")
      .insert({
        id,
        user_id: u,
        titulo: t.title,
        tipo: t.kind === "work" ? "trabalho" : "pessoal",
        horario: normalizeTime(t.time),
        duracao_min: t.duration ?? null,
        prioridade: t.priority,
        data: key,
        notas: t.notes ?? null,
      } as never)
      .then(({ error }) => error && toastErr("Adicionar tarefa", error));
  },
  toggleTask(key: string, id: string) {
    const day = ensureDay(key);
    const task = day.tasks.find((x) => x.id === id);
    if (!task) return;
    const next = !task.done;
    mutateLocal(() => {
      task.done = next;
    });
    supabase
      .from("tarefas")
      .update({ concluida: next })
      .eq("id", id)
      .then(({ error }) => error && toastErr("Tarefa", error));
  },
  removeTask(key: string, id: string) {
    mutateLocal(() => {
      const d = ensureDay(key);
      d.tasks = d.tasks.filter((x) => x.id !== id);
    });
    supabase
      .from("tarefas")
      .delete()
      .eq("id", id)
      .then(({ error }) => error && toastErr("Remover tarefa", error));
  },
  updateTask(key: string, id: string, patch: Partial<Omit<Task, "id">>) {
    const day = ensureDay(key);
    const task = day.tasks.find((x) => x.id === id);
    if (!task) return;
    mutateLocal(() => Object.assign(task, patch));
    const dbPatch: Record<string, unknown> = {};
    if (patch.title !== undefined) dbPatch.titulo = patch.title;
    if (patch.time !== undefined) dbPatch.horario = normalizeTime(patch.time);
    if (patch.duration !== undefined) dbPatch.duracao_min = patch.duration ?? null;
    if (patch.priority !== undefined) dbPatch.prioridade = patch.priority;
    if (patch.done !== undefined) dbPatch.concluida = patch.done;
    if (patch.kind !== undefined) dbPatch.tipo = patch.kind === "work" ? "trabalho" : "pessoal";
    if (patch.notes !== undefined) dbPatch.notas = patch.notes ?? null;
    if (Object.keys(dbPatch).length === 0) return;
    supabase
      .from("tarefas")
      .update(dbPatch as never)
      .eq("id", id)
      .then(({ error }) => error && toastErr("Atualizar tarefa", error));
  },
  moveTask(fromKey: string, id: string, toKey: string) {
    if (fromKey === toKey) return;
    const day = ensureDay(fromKey);
    const task = day.tasks.find((x) => x.id === id);
    if (!task) return;
    mutateLocal(() => {
      const from = ensureDay(fromKey);
      from.tasks = from.tasks.filter((x) => x.id !== id);
      ensureDay(toKey).tasks.push({ ...task });
    });
    supabase
      .from("tarefas")
      .update({ data: toKey } as never)
      .eq("id", id)
      .then(({ error }) => error && toastErr("Mover tarefa", error));
  },

  // ---------- Recurring tasks ----------
  addRecurring(r: Omit<RecurringTask, "id">) {
    const u = uid();
    if (!u) return;
    const id = crypto.randomUUID();
    const rec: RecurringTask = { ...r, id };
    mutateLocal(() => {
      db.recurring.push(rec);
    });
    supabase
      .from("tarefas_recorrentes")
      .insert({
        id,
        user_id: u,
        titulo: r.title,
        tipo: r.kind === "work" ? "trabalho" : "pessoal",
        horario: normalizeTime(r.time),
        duracao_min: r.duration ?? null,
        prioridade: r.priority,
        frequencia: r.frequency,
        data_inicio: r.startDate,
        data_fim: r.endDate ?? null,
        notas: r.notes ?? null,
      } as never)
      .then(({ error }) => error && toastErr("Recorrência", error));
  },
  removeRecurring(id: string) {
    mutateLocal(() => {
      db.recurring = db.recurring.filter((r) => r.id !== id);
      for (const d of Object.values(db.days)) {
        d.recurringDone = d.recurringDone.filter((x) => x !== id);
        d.recurringSkipped = d.recurringSkipped.filter((x) => x !== id);
      }
    });
    supabase
      .from("tarefas_recorrentes")
      .delete()
      .eq("id", id)
      .then(({ error }) => error && toastErr("Remover recorrência", error));
  },
  updateRecurring(id: string, patch: Partial<Omit<RecurringTask, "id">>) {
    const r = db.recurring.find((x) => x.id === id);
    if (!r) return;
    mutateLocal(() => Object.assign(r, patch));
    const dbPatch: Record<string, unknown> = {};
    if (patch.title !== undefined) dbPatch.titulo = patch.title;
    if (patch.time !== undefined) dbPatch.horario = normalizeTime(patch.time);
    if (patch.duration !== undefined) dbPatch.duracao_min = patch.duration ?? null;
    if (patch.priority !== undefined) dbPatch.prioridade = patch.priority;
    if (patch.kind !== undefined) dbPatch.tipo = patch.kind === "work" ? "trabalho" : "pessoal";
    if (patch.frequency !== undefined) dbPatch.frequencia = patch.frequency;
    if (patch.startDate !== undefined) dbPatch.data_inicio = patch.startDate;
    if (patch.endDate !== undefined) dbPatch.data_fim = patch.endDate ?? null;
    if (patch.notes !== undefined) dbPatch.notas = patch.notes ?? null;
    if (Object.keys(dbPatch).length === 0) return;
    supabase
      .from("tarefas_recorrentes")
      .update(dbPatch as never)
      .eq("id", id)
      .then(({ error }) => error && toastErr("Atualizar recorrência", error));
  },
  toggleRecurringDone(key: string, recId: string) {
    const day = ensureDay(key);
    const currentlyDone = day.recurringDone.includes(recId);
    mutateLocal(() => {
      if (currentlyDone) {
        day.recurringDone = day.recurringDone.filter((x) => x !== recId);
      } else {
        day.recurringDone.push(recId);
      }
    });
    // Build new done_dates array from all days
    const doneDates = Object.entries(db.days)
      .filter(([, d]) => d.recurringDone.includes(recId))
      .map(([k]) => k);
    supabase
      .from("tarefas_recorrentes")
      .update({ done_dates: doneDates })
      .eq("id", recId)
      .then(({ error }) => error && toastErr("Recorrência", error));
  },
  skipRecurringForDay(key: string, recId: string) {
    const day = ensureDay(key);
    mutateLocal(() => {
      if (!day.recurringSkipped.includes(recId)) day.recurringSkipped.push(recId);
      day.recurringDone = day.recurringDone.filter((x) => x !== recId);
    });
    const skipped = Object.entries(db.days)
      .filter(([, d]) => d.recurringSkipped.includes(recId))
      .map(([k]) => k);
    const done = Object.entries(db.days)
      .filter(([, d]) => d.recurringDone.includes(recId))
      .map(([k]) => k);
    supabase
      .from("tarefas_recorrentes")
      .update({ skipped_dates: skipped, done_dates: done })
      .eq("id", recId)
      .then(({ error }) => error && toastErr("Recorrência", error));
  },

  // ---------- Exercises ----------
  addExercise(key: string, e: Omit<Exercise, "id" | "done">) {
    const u = uid();
    if (!u) return;
    const id = crypto.randomUUID();
    const parsed = parseRangeTime(e.time);
    mutateLocal(() => {
      ensureDay(key).exercises.push({ ...e, id, done: false });
    });
    supabase
      .from("treinos")
      .insert({
        id,
        user_id: u,
        modalidade: e.title,
        calorias_gastas: e.kcal ?? null,
        horario_inicio: parsed.inicio,
        horario_fim: parsed.fim,
        data: key,
      })
      .then(({ error }) => error && toastErr("Adicionar treino", error));
  },
  toggleExercise(key: string, id: string) {
    const day = ensureDay(key);
    const ex = day.exercises.find((x) => x.id === id);
    if (!ex) return;
    const next = !ex.done;
    mutateLocal(() => {
      ex.done = next;
    });
    supabase
      .from("treinos")
      .update({ concluido: next })
      .eq("id", id)
      .then(({ error }) => error && toastErr("Treino", error));
  },
  removeExercise(key: string, id: string) {
    mutateLocal(() => {
      const d = ensureDay(key);
      d.exercises = d.exercises.filter((x) => x.id !== id);
    });
    supabase
      .from("treinos")
      .delete()
      .eq("id", id)
      .then(({ error }) => error && toastErr("Remover treino", error));
  },
  updateExercise(key: string, id: string, patch: Partial<Omit<Exercise, "id">>) {
    const day = ensureDay(key);
    const ex = day.exercises.find((x) => x.id === id);
    if (!ex) return;
    mutateLocal(() => Object.assign(ex, patch));
    const dbPatch: Record<string, unknown> = {};
    if (patch.title !== undefined) dbPatch.modalidade = patch.title;
    if (patch.kcal !== undefined) dbPatch.calorias_gastas = patch.kcal ?? null;
    if (patch.done !== undefined) dbPatch.concluido = patch.done;
    if (patch.time !== undefined) {
      const parsed = parseRangeTime(patch.time);
      dbPatch.horario_inicio = parsed.inicio;
      dbPatch.horario_fim = parsed.fim;
    }
    if (Object.keys(dbPatch).length === 0) return;
    supabase
      .from("treinos")
      .update(dbPatch as never)
      .eq("id", id)
      .then(({ error }) => error && toastErr("Atualizar treino", error));
  },

  // ---------- Recurring exercises ----------
  addRecurringExercise(r: Omit<RecurringExercise, "id">) {
    const u = uid();
    if (!u) return;
    const id = crypto.randomUUID();
    const parsed = parseRangeTime(r.time);
    const rec: RecurringExercise = { ...r, id };
    mutateLocal(() => {
      db.recurringExercises.push(rec);
    });
    supabase
      .from("treinos_recorrentes")
      .insert({
        id,
        user_id: u,
        modalidade: r.title,
        calorias_gastas: r.kcal ?? null,
        horario_inicio: parsed.inicio,
        horario_fim: parsed.fim,
        frequencia: r.frequency,
        data_inicio: r.startDate,
        data_fim: r.endDate ?? null,
      })
      .then(({ error }) => error && toastErr("Recorrência treino", error));
  },
  removeRecurringExercise(id: string) {
    mutateLocal(() => {
      db.recurringExercises = db.recurringExercises.filter((r) => r.id !== id);
      for (const d of Object.values(db.days)) {
        d.recurringExerciseDone = d.recurringExerciseDone.filter((x) => x !== id);
        d.recurringExerciseSkipped = d.recurringExerciseSkipped.filter((x) => x !== id);
      }
    });
    supabase
      .from("treinos_recorrentes")
      .delete()
      .eq("id", id)
      .then(({ error }) => error && toastErr("Remover recorrência", error));
  },
  updateRecurringExercise(id: string, patch: Partial<Omit<RecurringExercise, "id">>) {
    const r = db.recurringExercises.find((x) => x.id === id);
    if (!r) return;
    mutateLocal(() => Object.assign(r, patch));
    const dbPatch: Record<string, unknown> = {};
    if (patch.title !== undefined) dbPatch.modalidade = patch.title;
    if (patch.kcal !== undefined) dbPatch.calorias_gastas = patch.kcal ?? null;
    if (patch.time !== undefined) {
      const parsed = parseRangeTime(patch.time);
      dbPatch.horario_inicio = parsed.inicio;
      dbPatch.horario_fim = parsed.fim;
    }
    if (patch.frequency !== undefined) dbPatch.frequencia = patch.frequency;
    if (patch.startDate !== undefined) dbPatch.data_inicio = patch.startDate;
    if (patch.endDate !== undefined) dbPatch.data_fim = patch.endDate ?? null;
    if (Object.keys(dbPatch).length === 0) return;
    supabase
      .from("treinos_recorrentes")
      .update(dbPatch as never)
      .eq("id", id)
      .then(({ error }) => error && toastErr("Atualizar recorrência", error));
  },
  toggleRecurringExerciseDone(key: string, recId: string) {
    const day = ensureDay(key);
    const done = day.recurringExerciseDone.includes(recId);
    mutateLocal(() => {
      if (done) {
        day.recurringExerciseDone = day.recurringExerciseDone.filter((x) => x !== recId);
      } else {
        day.recurringExerciseDone.push(recId);
      }
    });
    const dates = Object.entries(db.days)
      .filter(([, d]) => d.recurringExerciseDone.includes(recId))
      .map(([k]) => k);
    supabase
      .from("treinos_recorrentes")
      .update({ done_dates: dates })
      .eq("id", recId)
      .then(({ error }) => error && toastErr("Recorrência", error));
  },
  skipRecurringExerciseForDay(key: string, recId: string) {
    const day = ensureDay(key);
    mutateLocal(() => {
      if (!day.recurringExerciseSkipped.includes(recId))
        day.recurringExerciseSkipped.push(recId);
      day.recurringExerciseDone = day.recurringExerciseDone.filter((x) => x !== recId);
    });
    const skipped = Object.entries(db.days)
      .filter(([, d]) => d.recurringExerciseSkipped.includes(recId))
      .map(([k]) => k);
    const done = Object.entries(db.days)
      .filter(([, d]) => d.recurringExerciseDone.includes(recId))
      .map(([k]) => k);
    supabase
      .from("treinos_recorrentes")
      .update({ skipped_dates: skipped, done_dates: done })
      .eq("id", recId)
      .then(({ error }) => error && toastErr("Recorrência", error));
  },

  // ---------- Food ----------
  addFood(key: string, f: Omit<FoodItem, "id">) {
    const u = uid();
    if (!u) return;
    const id = crypto.randomUUID();
    const mealMap: Record<MealKey, string> = {
      breakfast: "cafe",
      lunch: "almoco",
      snack: "lanche",
      dinner: "jantar",
    };
    mutateLocal(() => {
      ensureDay(key).food.push({ ...f, id });
    });
    supabase
      .from("refeicoes")
      .insert({
        id,
        user_id: u,
        tipo: mealMap[f.meal],
        alimento: f.name,
        calorias: f.kcal,
        data: key,
      })
      .then(({ error }) => error && toastErr("Adicionar refeição", error));
  },
  removeFood(key: string, id: string) {
    mutateLocal(() => {
      const d = ensureDay(key);
      d.food = d.food.filter((x) => x.id !== id);
    });
    supabase
      .from("refeicoes")
      .delete()
      .eq("id", id)
      .then(({ error }) => error && toastErr("Remover refeição", error));
  },

  // ---------- Expenses ----------
  addExpense(key: string, e: Omit<Expense, "id">): string | undefined {
    const u = uid();
    if (!u) return;
    const id = crypto.randomUUID();
    mutateLocal(() => {
      ensureDay(key).expenses.push({ ...e, id });
    });
    insertGasto({
      id,
      user_id: u,
      descricao: e.desc,
      valor: e.amount,
      categoria: e.category,
      data: key,
      ...(e.method ? { forma_pagamento: e.method } : {}),
    }).then(({ error }) => error && toastErr("Adicionar gasto", error));
    return id;
  },

  /** Igual a addExpense, mas espera a gravação no banco antes de devolver o id. */
  async addExpenseAwaited(
    key: string,
    e: Omit<Expense, "id">,
  ): Promise<string | undefined> {
    const u = uid();
    if (!u) return;
    const id = crypto.randomUUID();
    mutateLocal(() => {
      ensureDay(key).expenses.push({ ...e, id });
    });
    const { error } = await insertGasto({
      id,
      user_id: u,
      descricao: e.desc,
      valor: e.amount,
      categoria: e.category,
      data: key,
      ...(e.method ? { forma_pagamento: e.method } : {}),
    });
    if (error) {
      toastErr("Adicionar gasto", error);
      return undefined;
    }
    return id;
  },
  updateExpense(key: string, id: string, patch: Partial<Omit<Expense, "id">>) {
    mutateLocal(() => {
      const d = ensureDay(key);
      d.expenses = d.expenses.map((x) => (x.id === id ? { ...x, ...patch } : x));
    });
    const row: {
      descricao?: string;
      valor?: number;
      categoria?: string;
      forma_pagamento?: string | null;
      observacao?: string | null;
    } = {};
    if (patch.desc !== undefined) row.descricao = patch.desc;
    if (patch.amount !== undefined) row.valor = patch.amount;
    if (patch.category !== undefined) row.categoria = patch.category;
    if ("method" in patch) row.forma_pagamento = patch.method ?? null;
    if ("note" in patch) row.observacao = patch.note?.trim() || null;
    supabase
      .from("gastos")
      .update(row as never)
      .eq("id", id)
      .then(({ error }) => {
        if (!error) return;
        if (/forma_pagamento/i.test(error.message)) {
          toast.error("Falta aplicar a atualização do banco (forma de pagamento) no Lovable.");
        } else if (/observacao/i.test(error.message)) {
          toast.error("Falta aplicar a atualização do banco (nota) no Lovable.");
        } else toastErr("Editar gasto", error);
      });
  },
  removeExpense(key: string, id: string) {
    mutateLocal(() => {
      const d = ensureDay(key);
      d.expenses = d.expenses.filter((x) => x.id !== id);
    });
    supabase
      .from("gastos")
      .delete()
      .eq("id", id)
      .then(({ error }) => error && toastErr("Remover gasto", error));
  },

  // ---------- Reading + book ----------
  setPages(key: string, pages: number) {
    const day = ensureDay(key);
    const prev = day.reading.pages;
    const newP = Math.max(0, pages);
    const delta = newP - prev;
    const book = settings.currentBook;
    const nextPage = Math.max(0, Math.min(book.total, book.page + delta));
    mutateLocal(() => {
      day.reading.pages = newP;
      settings = { ...settings, currentBook: { ...book, page: nextPage } };
    });
    upsertLeitura(key, newP);
    if (delta !== 0) persistCurrentBook({ ...book, page: nextPage });
  },

  // ---------- Water ----------
  setWater(key: string, liters: number) {
    const clamp = Math.max(0, Math.round(liters * 100) / 100);
    mutateLocal(() => {
      ensureDay(key).water = clamp;
    });
    upsertAgua(key, clamp);
  },

  // ---------- Settings ----------
  updateSettings(patch: Partial<Settings>) {
    const u = uid();
    if (!u) return;

    const prev = settings;
    const next = { ...settings, ...patch };
    mutateLocal(() => {
      settings = next;
    });

    // income/saved -> financas_mes (current month)
    if (patch.income !== undefined || patch.saved !== undefined) {
      const { mes, ano } = currentMonthYear();
      supabase
        .from("financas_mes")
        .upsert(
          { user_id: u, mes, ano, salario: next.income, guardado: next.saved },
          { onConflict: "user_id,mes,ano" },
        )
        .then(({ error }) => error && toastErr("Finanças mês", error));
    }

    // fixedExpenses -> gastos_fixos diff
    if (patch.fixedExpenses) {
      const prevIds = new Set(prev.fixedExpenses.map((f) => f.id));
      const nextIds = new Set(patch.fixedExpenses.map((f) => f.id));
      const added = patch.fixedExpenses.filter((f) => !prevIds.has(f.id));
      const removed = prev.fixedExpenses.filter((f) => !nextIds.has(f.id));
      if (added.length > 0) {
        supabase
          .from("gastos_fixos")
          .insert(
            added.map((f) => ({
              id: f.id,
              user_id: u,
              descricao: f.desc,
              valor: f.amount,
              categoria: f.category ?? null,
            })),
          )
          .then(({ error }) => error && toastErr("Gasto fixo", error));
      }
      for (const r of removed) {
        supabase
          .from("gastos_fixos")
          .delete()
          .eq("id", r.id)
          .then(({ error }) => error && toastErr("Remover gasto fixo", error));
      }
    }

    // installments -> compras_parceladas diff
    if (patch.installments) {
      const prevIds = new Set(prev.installments.map((f) => f.id));
      const nextIds = new Set(patch.installments.map((f) => f.id));
      const added = patch.installments.filter((f) => !prevIds.has(f.id));
      const removed = prev.installments.filter((f) => !nextIds.has(f.id));
      const changed = patch.installments.filter((f) => {
        const old = prev.installments.find((p) => p.id === f.id);
        return !!old && old.category !== f.category;
      });
      for (const f of changed) {
        supabase
          .from("compras_parceladas")
          .update({ categoria: f.category ?? null } as never)
          .eq("id", f.id)
          .then(({ error }) => error && toastErr("Categoria da compra parcelada", error));
      }
      if (added.length > 0) {
        const base = added.map((i) => ({
          id: i.id,
          user_id: u,
          descricao: i.desc,
          valor_total: i.totalAmount,
          total_parcelas: i.installments,
          categoria: i.category ?? null,
          data_inicio: `${i.startMonth}-01`,
        }));
        const withInicio = added.map((i, k) => ({
          ...base[k],
          inicio_compra: i.inicio ? `${i.inicio}-01` : null,
          parcelas_total: i.parcelasTotal ?? null,
        }));
        supabase
          .from("compras_parceladas")
          .insert(withInicio as never)
          .then(({ error }) => {
            if (!error) return;
            // Se a migration do início ainda não foi aplicada, salva sem as colunas novas.
            if (/inicio_compra|parcelas_total/i.test(error.message)) {
              supabase
                .from("compras_parceladas")
                .insert(base)
                .then(({ error: e2 }) => e2 && toastErr("Compra parcelada", e2));
              toast.error("Falta aplicar no Lovable a migration de início das compras parceladas.");
            } else toastErr("Compra parcelada", error);
          });
      }
      for (const r of removed) {
        supabase
          .from("compras_parceladas")
          .delete()
          .eq("id", r.id)
          .then(({ error }) => error && toastErr("Remover parcela", error));
      }
    }

    // config columns
    const cfgPatch: Record<string, unknown> = { user_id: u };
    let touched = false;
    if (patch.kcalGoal !== undefined) { cfgPatch.meta_calorias = patch.kcalGoal; touched = true; }
    if (patch.pagesGoal !== undefined) { cfgPatch.meta_paginas = patch.pagesGoal; touched = true; }
    if (patch.spendMax !== undefined) { cfgPatch.spend_max = patch.spendMax; touched = true; }
    if (patch.waterGoal !== undefined) { cfgPatch.meta_agua = patch.waterGoal; touched = true; }
    if (patch.readingTime !== undefined) { cfgPatch.reading_time = patch.readingTime; touched = true; }
    if (patch.studyTime !== undefined) { cfgPatch.study_time = patch.studyTime; touched = true; }
    if (patch.workTime !== undefined) { cfgPatch.work_time = patch.workTime; touched = true; }
    if (patch.workTimes !== undefined) { cfgPatch.work_times = patch.workTimes; touched = true; }
    if (patch.currentBook !== undefined) { cfgPatch.current_book = patch.currentBook; touched = true; }
    if (touched) {
      supabase
        .from("configuracoes")
        .upsert(cfgPatch as Database["public"]["Tables"]["configuracoes"]["Insert"])
        .then(({ error }) => error && toastErr("Configurações", error));
    }
  },

  // ---------- Backlog (to-do list without a date) ----------
  addBacklog(t: Omit<BacklogTask, "id">) {
    const u = uid();
    if (!u) return;
    const id = crypto.randomUUID();
    const item: BacklogTask = { ...t, id };
    mutateLocal(() => {
      db.backlog.push(item);
    });
    (supabase.from as never as (t: string) => { insert: (r: unknown) => Promise<{ error: unknown }> })(
      "tarefas_backlog",
    )
      .insert({ id, user_id: u, titulo: t.title, prioridade: t.priority, notas: t.notes ?? null })
      .then(({ error }) => error && toastErr("Adicionar à lista", error));
  },
  removeBacklog(id: string) {
    mutateLocal(() => {
      db.backlog = db.backlog.filter((b) => b.id !== id);
    });
    (supabase.from as never as (t: string) => { delete: () => { eq: (c: string, v: string) => Promise<{ error: unknown }> } })(
      "tarefas_backlog",
    )
      .delete()
      .eq("id", id)
      .then(({ error }) => error && toastErr("Remover da lista", error));
  },
  updateBacklog(id: string, patch: Partial<Omit<BacklogTask, "id">>) {
    const item = db.backlog.find((b) => b.id === id);
    if (!item) return;
    mutateLocal(() => Object.assign(item, patch));
    const dbPatch: Record<string, unknown> = {};
    if (patch.title !== undefined) dbPatch.titulo = patch.title;
    if (patch.priority !== undefined) dbPatch.prioridade = patch.priority;
    if (patch.notes !== undefined) dbPatch.notas = patch.notes ?? null;
    if (Object.keys(dbPatch).length === 0) return;
    (supabase.from as never as (t: string) => { update: (p: unknown) => { eq: (c: string, v: string) => Promise<{ error: unknown }> } })(
      "tarefas_backlog",
    )
      .update(dbPatch)
      .eq("id", id)
      .then(({ error }) => error && toastErr("Atualizar item", error));
  },
  allocateBacklog(
    id: string,
    dateKey: string,
    opts: { time?: string; duration?: number; kind?: TaskKind } = {},
  ) {
    const item = db.backlog.find((b) => b.id === id);
    if (!item) return;
    // Create a real task on that day, then remove from backlog
    actions.addTask(dateKey, {
      title: item.title,
      priority: item.priority,
      notes: item.notes,
      kind: opts.kind ?? "personal",
      time: opts.time,
      duration: opts.duration,
    });
    actions.removeBacklog(id);
  },
};

// ============================================================================
// SELECTORS / HOOKS
// ============================================================================

const EMPTY_RECURRING: RecurringTask[] = [];
const EMPTY_RECURRING_EX: RecurringExercise[] = [];
const EMPTY_BACKLOG: BacklogTask[] = [];

export function useBacklog(): BacklogTask[] {
  return useSyncExternalStore(
    subscribe,
    () => db.backlog,
    () => EMPTY_BACKLOG,
  );
}
const EMPTY_DAYS: Record<string, DayData> = {};

export function getDay(key: string): DayData {
  return db.days[key] ?? EMPTY_DAY;
}

export function useDay(key: string): DayData {
  return useSyncExternalStore(
    subscribe,
    () => db.days[key] ?? EMPTY_DAY,
    () => EMPTY_DAY,
  );
}

export function useAllDays(): Record<string, DayData> {
  return useSyncExternalStore(
    subscribe,
    () => db.days,
    () => EMPTY_DAYS,
  );
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    subscribe,
    () => settings,
    () => defaultSettings,
  );
}

export function useRecurring(): RecurringTask[] {
  return useSyncExternalStore(
    subscribe,
    () => db.recurring,
    () => EMPTY_RECURRING,
  );
}

export function useRecurringExercises(): RecurringExercise[] {
  return useSyncExternalStore(
    subscribe,
    () => db.recurringExercises,
    () => EMPTY_RECURRING_EX,
  );
}

export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => hydrated,
    () => false,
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

// ============================================================================
// RECURRING EXPANSION
// ============================================================================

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
  const dow = parseDateKey(dateKey).getDay();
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
      notes: r.notes,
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

// ============================================================================
// SUMMARY
// ============================================================================

export function summarize(d: DayData) {
  return {
    tasksDone: d.tasks.filter((t) => t.done).length,
    tasksTotal: d.tasks.length,
    kcal: d.food.reduce((s, f) => s + (Number(f.kcal) || 0), 0),
    // Voucher (Caju) fica separado: não conta como gasto do seu dinheiro.
    spent: d.expenses.filter((e) => e.method !== "vale").reduce((s, e) => s + (Number(e.amount) || 0), 0),
    pages: d.reading.pages,
    water: d.water ?? 0,
    exercisesDone: d.exercises.filter((e) => e.done).length,
    exercisesTotal: d.exercises.length,
  };
}
