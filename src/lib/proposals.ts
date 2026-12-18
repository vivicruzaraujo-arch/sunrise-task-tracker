import { getAllCategories } from "@/lib/categories";
import { addIncome, incomeLabel, safeIncomeType } from "@/lib/income";
import {
  actions,
  getDay,
  PAYMENT_METHODS,
  paymentLabel,
  type ExpenseCategory,
  type MealKey,
  type PaymentMethod,
  type Priority,
} from "@/lib/store";

// Itens sugeridos pela IA (ou por um extrato) antes da usuária confirmar.
export type Proposal =
  | {
      kind: "task";
      title: string;
      date: string;
      time?: string | null;
      priority?: Priority;
      taskKind?: "work" | "personal";
      notes?: string | null;
    }
  | { kind: "expense"; desc: string; amount: number; category?: string; date: string; method?: string | null }
  | { kind: "food"; name: string; kcal: number; meal?: MealKey; date: string }
  | { kind: "water"; liters: number; date: string }
  | { kind: "income"; desc: string; amount: number; incomeType?: string; date: string }
  | { kind: "exercise"; title: string; kcal?: number | null; time?: string | null; date: string };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

export function safeDate(d: unknown, fallback: string): string {
  return typeof d === "string" && DATE_RE.test(d) ? d : fallback;
}
function safeTime(t: unknown): string | undefined {
  return typeof t === "string" && TIME_RE.test(t) ? t : undefined;
}
export function safeMethod(m: unknown): PaymentMethod | undefined {
  return PAYMENT_METHODS.some((p) => p.key === m) ? (m as PaymentMethod) : undefined;
}
export function safeCategory(c: unknown): ExpenseCategory {
  return getAllCategories().includes(c as ExpenseCategory) ? (c as ExpenseCategory) : "Outros";
}

/** Grava um item confirmado usando as mesmas ações do resto do app. */
export function applyProposal(p: Proposal, today: string) {
  const date = safeDate(p.date, today);
  switch (p.kind) {
    case "task":
      actions.addTask(date, {
        title: p.title,
        time: safeTime(p.time),
        priority: (["Alta", "Média", "Baixa"] as Priority[]).includes(p.priority as Priority)
          ? (p.priority as Priority)
          : "Média",
        kind: p.taskKind === "work" ? "work" : "personal",
        notes: p.notes ?? undefined,
      });
      break;
    case "expense":
      actions.addExpense(date, {
        desc: p.desc,
        amount: Math.abs(Number(p.amount) || 0),
        category: safeCategory(p.category),
        method: safeMethod(p.method),
      });
      break;
    case "food":
      actions.addFood(date, {
        name: p.name,
        kcal: Math.max(0, Math.round(Number(p.kcal) || 0)),
        meal: (["breakfast", "lunch", "snack", "dinner"] as MealKey[]).includes(p.meal as MealKey)
          ? (p.meal as MealKey)
          : mealByHour(),
      });
      break;
    case "income":
      addIncome({
        desc: p.desc,
        amount: Math.abs(Number(p.amount) || 0),
        type: safeIncomeType(p.incomeType),
        date,
      });
      break;
    case "water": {
      const current = getDay(date).water ?? 0;
      actions.setWater(date, Math.round((current + (Number(p.liters) || 0)) * 100) / 100);
      break;
    }
    case "exercise":
      actions.addExercise(date, {
        title: p.title,
        kcal: p.kcal ? Math.round(Number(p.kcal)) : undefined,
        time: safeTime(p.time),
      });
      break;
  }
}

export function mealByHour(d = new Date()): MealKey {
  const h = d.getHours();
  if (h < 11) return "breakfast";
  if (h < 15) return "lunch";
  if (h < 18) return "snack";
  return "dinner";
}

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const MEAL_LABEL: Record<string, string> = {
  breakfast: "Café",
  lunch: "Almoço",
  snack: "Lanche",
  dinner: "Jantar",
};

export function describeProposal(p: Proposal): { tag: string; text: string; detail?: string } {
  const when = (d: string) =>
    new Date(d + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
  switch (p.kind) {
    case "task":
      return {
        tag: p.taskKind === "work" ? "Trabalho" : "Pessoal",
        text: p.title,
        detail: [when(p.date), p.time, p.priority].filter(Boolean).join(" · ") + (p.notes ? ` — ${p.notes}` : ""),
      };
    case "expense":
      return {
        tag: "Gasto",
        text: `${p.desc} · ${brl(Number(p.amount) || 0)}`,
        detail: [safeCategory(p.category), paymentLabel(safeMethod(p.method)), when(p.date)].filter(Boolean).join(" · "),
      };
    case "food":
      return { tag: "Refeição", text: `${p.name} · ${Math.round(p.kcal)} kcal`, detail: `${MEAL_LABEL[p.meal ?? ""] ?? ""} · ${when(p.date)}` };
    case "income":
      return {
        tag: "Entrada",
        text: `${p.desc} · +${brl(Number(p.amount) || 0)}`,
        detail: `${incomeLabel(p.incomeType)} · ${when(p.date)}`,
      };
    case "water":
      return { tag: "Água", text: `+${p.liters} L`, detail: when(p.date) };
    case "exercise":
      return { tag: "Treino", text: p.title, detail: [p.kcal ? `${p.kcal} kcal` : null, when(p.date)].filter(Boolean).join(" · ") };
  }
}
