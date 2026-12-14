import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export type IncomeType = "salario" | "pix_recebido" | "rendimento" | "reembolso" | "freela" | "beneficio" | "outros";

export const INCOME_TYPES: { key: IncomeType; label: string }[] = [
  { key: "salario", label: "Salário" },
  { key: "pix_recebido", label: "Pix recebido" },
  { key: "freela", label: "Freela / extra" },
  { key: "rendimento", label: "Rendimento" },
  { key: "reembolso", label: "Reembolso" },
  { key: "beneficio", label: "Benefício" },
  { key: "outros", label: "Outros" },
];
export const incomeLabel = (t?: string) => INCOME_TYPES.find((i) => i.key === t)?.label ?? "Outros";
export const safeIncomeType = (t: unknown): IncomeType =>
  INCOME_TYPES.some((i) => i.key === t) ? (t as IncomeType) : "outros";

export interface IncomeEntry {
  id: string;
  desc: string;
  amount: number;
  type: IncomeType;
  date: string;
}

// A tabela é nova e ainda não está nos tipos gerados do Supabase.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = () => (supabase as any).from("entradas");

let entries: IncomeEntry[] = [];
let loadedFor: string | null = null;
let missingTable = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function load(userId: string) {
  loadedFor = userId;
  const { data, error } = await table().select("*").eq("user_id", userId);
  if (error) {
    missingTable = /entradas/i.test(error.message);
    emit();
    return;
  }
  missingTable = false;
  entries = (data ?? []).map((r: { id: string; descricao: string; valor: number; tipo: string; data: string }) => ({
    id: r.id,
    desc: r.descricao,
    amount: Number(r.valor),
    type: safeIncomeType(r.tipo),
    date: r.data,
  }));
  emit();
}

export function useIncomeEntries(): { entries: IncomeEntry[]; missingTable: boolean } {
  const { user } = useAuth();
  useEffect(() => {
    if (user && loadedFor !== user.id) load(user.id);
  }, [user]);
  const list = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => entries,
    () => entries,
  );
  return { entries: list, missingTable };
}

export function getIncomeEntries() {
  return entries;
}

export function addIncome(e: Omit<IncomeEntry, "id">) {
  if (!loadedFor) return;
  const id = crypto.randomUUID();
  entries = [...entries, { ...e, id }];
  emit();
  table()
    .insert({ id, user_id: loadedFor, descricao: e.desc, valor: e.amount, tipo: e.type, data: e.date })
    .then(({ error }: { error: { message: string } | null }) => {
      if (!error) return;
      entries = entries.filter((x) => x.id !== id);
      emit();
      toast.error(
        /entradas/i.test(error.message)
          ? "Falta aplicar no Lovable a migration de entradas."
          : "Não consegui salvar a entrada.",
      );
    });
}

export function removeIncome(id: string) {
  const prev = entries;
  entries = entries.filter((x) => x.id !== id);
  emit();
  table()
    .delete()
    .eq("id", id)
    .then(({ error }: { error: unknown }) => {
      if (error) {
        entries = prev;
        emit();
        toast.error("Não consegui remover a entrada.");
      }
    });
}
