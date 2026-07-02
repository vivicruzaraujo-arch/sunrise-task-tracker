import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const STORAGE_KEY = "routine.v1";
const SETTINGS_KEY = "routine.settings.v1";
const MIGRATED_FLAG = "routine.migrated.v2";

type LegacyDay = {
  tasks?: Array<{ id: string; title: string; time?: string; duration?: number; priority: string; done: boolean; kind: string }>;
  exercises?: Array<{ id: string; title: string; time?: string; kcal?: number; done: boolean }>;
  food?: Array<{ id: string; meal: string; name: string; kcal: number }>;
  expenses?: Array<{ id: string; desc: string; amount: number; category: string }>;
  reading?: { pages: number };
  water?: number;
};

type LegacyDB = {
  days?: Record<string, LegacyDay>;
  recurring?: Array<{ id: string; title: string; time?: string; duration?: number; priority: string; kind: string; frequency: string; startDate: string; endDate?: string }>;
  recurringExercises?: Array<{ id: string; title: string; time?: string; kcal?: number; frequency: string; startDate: string; endDate?: string }>;
};

const MEAL_MAP: Record<string, string> = {
  breakfast: "cafe",
  lunch: "almoco",
  snack: "lanche",
  dinner: "jantar",
};

function normalizeTime(t?: string): string | null {
  if (!t) return null;
  return t.length === 5 ? `${t}:00` : t;
}
function parseRange(t?: string): { inicio: string | null; fim: string | null } {
  if (!t) return { inicio: null, fim: null };
  const [s, e] = t.split("-");
  return { inicio: normalizeTime(s?.trim()), fim: normalizeTime(e?.trim()) };
}

export async function migrateLegacyIfNeeded(userId: string): Promise<void> {
  if (typeof window === "undefined") return;
  if (localStorage.getItem(MIGRATED_FLAG)) return;

  const dbRaw = localStorage.getItem(STORAGE_KEY);
  const settingsRaw = localStorage.getItem(SETTINGS_KEY);
  if (!dbRaw && !settingsRaw) {
    localStorage.setItem(MIGRATED_FLAG, "1");
    return;
  }

  try {
    const legacy: LegacyDB = dbRaw ? JSON.parse(dbRaw) : {};
    const legacySettings = settingsRaw ? JSON.parse(settingsRaw) : {};

    // Config
    if (legacySettings && typeof legacySettings === "object") {
      await supabase.from("configuracoes").upsert({
        user_id: userId,
        meta_calorias: legacySettings.kcalGoal,
        meta_paginas: legacySettings.pagesGoal,
        spend_max: legacySettings.spendMax,
        meta_agua: legacySettings.waterGoal,
        reading_time: legacySettings.readingTime,
        study_time: legacySettings.studyTime,
        work_time: legacySettings.workTime,
        work_times: legacySettings.workTimes ?? {},
        current_book: legacySettings.currentBook ?? null,
      });

      // Finanças mês atual
      if (legacySettings.income || legacySettings.saved) {
        const now = new Date();
        await supabase.from("financas_mes").upsert(
          {
            user_id: userId,
            mes: now.getMonth() + 1,
            ano: now.getFullYear(),
            salario: legacySettings.income ?? 0,
            guardado: legacySettings.saved ?? 0,
          },
          { onConflict: "user_id,mes,ano" },
        );
      }

      if (Array.isArray(legacySettings.fixedExpenses) && legacySettings.fixedExpenses.length) {
        await supabase.from("gastos_fixos").insert(
          legacySettings.fixedExpenses.map((f: { id: string; desc: string; amount: number; category?: string }) => ({
            id: f.id,
            user_id: userId,
            descricao: f.desc,
            valor: f.amount,
            categoria: f.category ?? null,
          })),
        );
      }
      if (Array.isArray(legacySettings.installments) && legacySettings.installments.length) {
        await supabase.from("compras_parceladas").insert(
          legacySettings.installments.map((i: { id: string; desc: string; totalAmount: number; installments: number; startMonth: string; category?: string }) => ({
            id: i.id,
            user_id: userId,
            descricao: i.desc,
            valor_total: i.totalAmount,
            total_parcelas: i.installments,
            categoria: i.category ?? null,
            data_inicio: `${i.startMonth}-01`,
          })),
        );
      }
    }

    // Recurring
    if (Array.isArray(legacy.recurring) && legacy.recurring.length) {
      await supabase.from("tarefas_recorrentes").insert(
        legacy.recurring.map((r) => ({
          id: r.id,
          user_id: userId,
          titulo: r.title,
          tipo: r.kind === "work" ? "trabalho" : "pessoal",
          horario: normalizeTime(r.time),
          duracao_min: r.duration ?? null,
          prioridade: r.priority,
          frequencia: r.frequency,
          data_inicio: r.startDate,
          data_fim: r.endDate ?? null,
        })),
      );
    }
    if (Array.isArray(legacy.recurringExercises) && legacy.recurringExercises.length) {
      await supabase.from("treinos_recorrentes").insert(
        legacy.recurringExercises.map((r) => {
          const p = parseRange(r.time);
          return {
            id: r.id,
            user_id: userId,
            modalidade: r.title,
            calorias_gastas: r.kcal ?? null,
            horario_inicio: p.inicio,
            horario_fim: p.fim,
            frequencia: r.frequency,
            data_inicio: r.startDate,
            data_fim: r.endDate ?? null,
          };
        }),
      );
    }

    // Days
    const days = legacy.days ?? {};
    const tarefas: unknown[] = [];
    const treinos: unknown[] = [];
    const refeicoes: unknown[] = [];
    const gastos: unknown[] = [];
    const agua: unknown[] = [];
    const leitura: unknown[] = [];
    for (const [dateKey, d] of Object.entries(days)) {
      for (const t of d.tasks ?? []) {
        tarefas.push({
          id: t.id,
          user_id: userId,
          titulo: t.title,
          tipo: t.kind === "work" ? "trabalho" : "pessoal",
          horario: normalizeTime(t.time),
          duracao_min: t.duration ?? null,
          prioridade: t.priority,
          concluida: t.done,
          data: dateKey,
        });
      }
      for (const e of d.exercises ?? []) {
        const p = parseRange(e.time);
        treinos.push({
          id: e.id,
          user_id: userId,
          modalidade: e.title,
          calorias_gastas: e.kcal ?? null,
          horario_inicio: p.inicio,
          horario_fim: p.fim,
          concluido: e.done,
          data: dateKey,
        });
      }
      for (const f of d.food ?? []) {
        refeicoes.push({
          id: f.id,
          user_id: userId,
          tipo: MEAL_MAP[f.meal] ?? "lanche",
          alimento: f.name,
          calorias: f.kcal,
          data: dateKey,
        });
      }
      for (const g of d.expenses ?? []) {
        gastos.push({
          id: g.id,
          user_id: userId,
          descricao: g.desc,
          valor: g.amount,
          categoria: g.category,
          data: dateKey,
        });
      }
      if (typeof d.water === "number" && d.water > 0) {
        agua.push({ user_id: userId, data: dateKey, litros: d.water });
      }
      if (d.reading && typeof d.reading.pages === "number" && d.reading.pages > 0) {
        leitura.push({ user_id: userId, data: dateKey, paginas_lidas: d.reading.pages });
      }
    }

    if (tarefas.length) await supabase.from("tarefas").insert(tarefas as never);
    if (treinos.length) await supabase.from("treinos").insert(treinos as never);
    if (refeicoes.length) await supabase.from("refeicoes").insert(refeicoes as never);
    if (gastos.length) await supabase.from("gastos").insert(gastos as never);
    if (agua.length)
      await supabase.from("agua").upsert(agua as never, { onConflict: "user_id,data" });
    if (leitura.length)
      await supabase.from("leitura").upsert(leitura as never, { onConflict: "user_id,data" });

    localStorage.setItem(MIGRATED_FLAG, "1");
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(SETTINGS_KEY);
    toast.success("Seus dados anteriores foram importados!");
  } catch (err) {
    console.error("legacy migration failed", err);
    toast.error("Não foi possível importar dados antigos, mas você pode continuar.");
    localStorage.setItem(MIGRATED_FLAG, "1");
  }
}
