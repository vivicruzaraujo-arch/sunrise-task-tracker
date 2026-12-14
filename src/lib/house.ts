import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { actions } from "@/lib/store";
import { useAuth } from "@/lib/auth";

export type Payer = "eu" | "parceiro";

export interface HouseEntry {
  id: string;
  tipo: "despesa" | "acerto";
  descricao: string;
  valor_total: number;
  minha_parte_pct: number;
  pago_por: Payer;
  data: string;
  gasto_id: string | null;
}

// A tabela é nova e ainda não está nos tipos gerados do Supabase.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = () => (supabase as any).from("despesas_casa");

const PREFS_KEY = "rotina.casa";
export function getHousePrefs(): { partner: string; pct: number } {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return { partner: "Meu noivo", pct: 50, ...JSON.parse(raw) };
  } catch {
    /* sem armazenamento */
  }
  return { partner: "Meu noivo", pct: 50 };
}
export function saveHousePrefs(p: { partner: string; pct: number }) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {
    /* sem armazenamento */
  }
}

export function myShare(e: Pick<HouseEntry, "valor_total" | "minha_parte_pct">) {
  return Math.round(e.valor_total * e.minha_parte_pct) / 100;
}

/** Saldo: positivo = o parceiro te deve; negativo = você deve a ele. */
export function balanceOf(entries: HouseEntry[]): number {
  let b = 0;
  for (const e of entries) {
    if (e.tipo === "acerto") b += e.pago_por === "eu" ? e.valor_total : -e.valor_total;
    else if (e.pago_por === "eu") b += e.valor_total - myShare(e);
    else b -= myShare(e);
  }
  return Math.round(b * 100) / 100;
}

export function useHouseEntries() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["despesas_casa", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<HouseEntry[]> => {
      const { data, error } = await table().select("*").eq("user_id", user!.id).order("data", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((r: HouseEntry) => ({
        ...r,
        valor_total: Number(r.valor_total),
        minha_parte_pct: Number(r.minha_parte_pct),
      }));
    },
  });
}

export function useHouseActions() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const refresh = () => qc.invalidateQueries({ queryKey: ["despesas_casa"] });

  async function addExpense(input: {
    descricao: string;
    valor_total: number;
    minha_parte_pct: number;
    pago_por: Payer;
    data: string;
  }) {
    if (!user) return;
    const share = myShare(input);
    // Sua parte entra nos gastos pessoais, na categoria Casa. A gravação é
    // esperada: a linha da casa referencia esse gasto por gasto_id.
    let gastoId: string | undefined;
    if (share > 0) {
      gastoId = await actions.addExpenseAwaited(input.data, {
        desc: `🏠 ${input.descricao}`,
        amount: share,
        category: "Casa",
      });
      if (!gastoId) return;
    }
    const { error } = await table().insert({ ...input, tipo: "despesa", user_id: user.id, gasto_id: gastoId ?? null });
    if (error) {
      if (gastoId) actions.removeExpense(input.data, gastoId);
      toast.error("Não consegui salvar a despesa da casa.");
      return;
    }
    toast.success(`Salvo! Sua parte (R$ ${share.toFixed(2)}) já está nos seus gastos.`);
    refresh();
  }

  async function addSettlement(input: { valor: number; pago_por: Payer; data: string }) {
    if (!user) return;
    const { error } = await table().insert({
      tipo: "acerto",
      descricao: "Acerto de contas",
      valor_total: input.valor,
      minha_parte_pct: 0,
      pago_por: input.pago_por,
      data: input.data,
      user_id: user.id,
    });
    if (error) toast.error("Não consegui registrar o acerto.");
    else toast.success("Acerto registrado ✿");
    refresh();
  }

  async function remove(e: HouseEntry) {
    const { error } = await table().delete().eq("id", e.id);
    if (error) {
      toast.error("Não consegui remover.");
      return;
    }
    if (e.gasto_id) actions.removeExpense(e.data, e.gasto_id);
    refresh();
  }

  return { addExpense, addSettlement, remove };
}
