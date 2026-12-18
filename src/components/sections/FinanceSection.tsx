import { useState } from "react";
import {
  Plus,
  Trash2,
  Wallet,
  UtensilsCrossed,
  Car,
  Gamepad2,
  HeartPulse,
  BookOpen,
  Dumbbell,
  Package,
  Sparkles,
  Home,
  Users,
  Hammer,
} from "lucide-react";
import {
  actions,
  PAYMENT_METHODS,
  paymentLabel,
  type Expense,
  type ExpenseCategory,
  type PaymentMethod,
} from "@/lib/store";

const LAST_METHOD_KEY = "rotina.ultimaFormaPagamento";
function lastMethod(): PaymentMethod {
  try {
    const v = localStorage.getItem(LAST_METHOD_KEY) as PaymentMethod | null;
    if (v && PAYMENT_METHODS.some((p) => p.key === v)) return v;
  } catch {
    /* sem armazenamento */
  }
  return "pix";
}
import { SectionCard } from "../SectionCard";
import { useExpenseCategories } from "@/lib/categories";
import { getShowVoucher } from "@/lib/prefs";

export const CATEGORY_ICONS: Record<
  string,
  React.ComponentType<{ size?: number; className?: string }>
> = {
  Alimentação: UtensilsCrossed,
  Carro: Car,
  Lazer: Gamepad2,
  Saúde: HeartPulse,
  Estudos: BookOpen,
  Fitness: Dumbbell,
  Beleza: Sparkles,
  Casa: Home,
  Família: Users,
  Obra: Hammer,
  Outros: Package,
};

export function categoryIcon(cat?: string) {
  if (cat && cat in CATEGORY_ICONS)
    return CATEGORY_ICONS[cat as ExpenseCategory];
  return Package;
}

export function FinanceSection({
  dateKey,
  expenses,
}: {
  dateKey: string;
  expenses: Expense[];
}) {
  const { all: categoryOptions } = useExpenseCategories();
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");
  const [cat, setCat] = useState<ExpenseCategory>("Alimentação");
  const [method, setMethod] = useState<PaymentMethod>(() =>
    typeof window === "undefined" ? "pix" : lastMethod(),
  );

  const total = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);

  function add() {
    if (!desc.trim() || !amount) return;
    actions.addExpense(dateKey, {
      desc: desc.trim(),
      amount: Number(amount) || 0,
      category: cat,
      method,
    });
    try {
      localStorage.setItem(LAST_METHOD_KEY, method);
    } catch {
      /* sem armazenamento */
    }
    setDesc("");
    setAmount("");
  }

  return (
    <SectionCard
      title="Finanças do dia"
      accent="teal-deep"
      icon={<Wallet size={18} className="text-[color:var(--teal-deep)]" />}
      right={
        <span className="text-base font-serif text-[color:var(--teal-deep)] whitespace-nowrap">
          R$ {total.toFixed(2)}
        </span>
      }
    >
      <ul className="divide-y divide-border">
        {expenses.length === 0 && (
          <li className="text-sm text-muted-foreground py-3">
            Nenhum gasto registrado hoje.
          </li>
        )}
        {expenses.map((e) => {
          const Icon = categoryIcon(e.category);
          return (
            <li key={e.id} className="flex items-center gap-3 py-2.5 group">
              <span className="grid place-items-center h-8 w-8 rounded-full bg-[color:var(--teal-soft)] text-[color:var(--teal-deep)] shrink-0">
                <Icon size={15} />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm truncate">{e.desc}</p>
                <p className="text-xs text-muted-foreground">
                  {e.category}
                  {e.method && <> · {paymentLabel(e.method)}</>}
                </p>
              </div>
              <span className="text-sm font-medium">R$ {e.amount.toFixed(2)}</span>
              <button
                onClick={() => actions.removeExpense(dateKey, e.id)}
                className="p-2 -m-1 rounded-full can-hover:opacity-0 can-hover:group-hover:opacity-100 text-muted-foreground hover:text-destructive transition"
              >
                <Trash2 size={15} />
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 space-y-2">
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
          <input
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Descrição"
            className="min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          <input
            type="number"
            inputMode="decimal"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="R$"
            className="min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2">
          <select
            value={cat}
            onChange={(e) => setCat(e.target.value as ExpenseCategory)}
            aria-label="Categoria"
            className="min-w-0 rounded-md border border-input bg-background px-2 py-2 text-sm"
          >
            {categoryOptions.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            aria-label="Forma de pagamento"
            className="min-w-0 rounded-md border border-input bg-background px-2 py-2 text-sm"
          >
            {PAYMENT_METHODS.filter((m) => m.key !== "vale" || getShowVoucher()).map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}
              </option>
            ))}
          </select>
          <button
            onClick={add}
            className="inline-flex items-center justify-center gap-1 rounded-md bg-[color:var(--pink)] text-white px-3 py-2 text-sm font-medium hover:opacity-90 transition"
          >
            <Plus size={16} /> Gasto
          </button>
        </div>
      </div>
    </SectionCard>
  );
}
