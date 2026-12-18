import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

// Categorias padrão: sempre existem e não podem ser removidas.
export const DEFAULT_EXPENSE_CATEGORIES = [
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

// A tabela é nova e ainda não está nos tipos gerados do Supabase.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = () => (supabase as any).from("categorias_gasto");

let custom: string[] = [];
let loadedFor: string | null = null;
let missingTable = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function allList(): string[] {
  return [...DEFAULT_EXPENSE_CATEGORIES, ...custom];
}

async function load(userId: string) {
  loadedFor = userId;
  const { data, error } = await table().select("*").eq("user_id", userId);
  if (error) {
    missingTable = /categorias_gasto/i.test(error.message);
    emit();
    return;
  }
  missingTable = false;
  custom = (data ?? []).map((r: { nome: string }) => r.nome);
  emit();
}

export function useExpenseCategories(): { all: string[]; custom: string[]; missingTable: boolean } {
  const { user } = useAuth();
  useEffect(() => {
    if (user && loadedFor !== user.id) load(user.id);
  }, [user]);
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => custom,
    () => custom,
  );
  return { all: allList(), custom: [...custom], missingTable };
}

// Lista atual, sem hook (para validar a IA e os dados que chegam).
export function getAllCategories(): string[] {
  return allList();
}

export function addCategory(nomeBruto: string): string | null {
  const nome = nomeBruto.trim().replace(/\s+/g, " ");
  if (!nome) return "Digite um nome para a categoria.";
  if (nome.length > 30) return "O nome pode ter até 30 letras.";
  if (allList().some((c) => c.toLowerCase() === nome.toLowerCase())) return "Essa categoria já existe.";
  if (!loadedFor) return "Entre na sua conta para criar categorias.";
  const userId = loadedFor;
  custom = [...custom, nome];
  emit();
  table()
    .insert({ user_id: userId, nome })
    .then(({ error }: { error: { message: string } | null }) => {
      if (!error) return;
      custom = custom.filter((c) => c !== nome);
      emit();
      toast.error(
        /categorias_gasto/i.test(error.message)
          ? "Falta aplicar no Lovable a migration de categorias."
          : "Não consegui criar a categoria.",
      );
    });
  return null;
}

export function removeCategory(nome: string) {
  const prev = custom;
  custom = custom.filter((c) => c !== nome);
  emit();
  table()
    .delete()
    .eq("user_id", loadedFor)
    .eq("nome", nome)
    .then(({ error }: { error: unknown }) => {
      if (error) {
        custom = prev;
        emit();
        toast.error("Não consegui remover a categoria.");
      }
    });
}
