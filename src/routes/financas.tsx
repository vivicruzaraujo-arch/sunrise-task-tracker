import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Wallet,
  Plus,
  Trash2,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Save,
  CreditCard,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { AppLayout } from "@/components/AppLayout";
import { Progress } from "@/components/SectionCard";
import {
  useSettings,
  useAllDays,
  actions,
  todayKey,
  PAYMENT_METHODS,
  type ExpenseCategory,
  type PaymentMethod,
  type FixedExpense,
  type Installment,
} from "@/lib/store";
import { categoryIcon } from "@/components/sections/FinanceSection";
import { addIncome, incomeLabel, removeIncome, useIncomeEntries } from "@/lib/income";
import { buildMonthRows, shiftYm, ymIndex, ymLabel, ymShort } from "@/lib/month-summary";
import { MonthsSummary } from "@/components/MonthsSummary";
import { TopPix } from "@/components/TopPix";
import { parcelaNoMes } from "@/lib/parcelas-fatura";
import { topPixRecipients } from "@/lib/pix";
import { useShowVoucher } from "@/lib/prefs";
import { useExpenseCategories } from "@/lib/categories";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";


export const Route = createFileRoute("/financas")({
  head: () => ({
    meta: [
      { title: "Finanças — Rotina" },
      {
        name: "description",
        content: "Controle financeiro mensal com orçamento diário.",
      },
    ],
  }),
  component: FinancePage,
});

function monthKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function FinancePage() {
  const settings = useSettings();
  const days = useAllDays();
  const now = new Date();
  const nowYm = monthKey(now);
  const [selYm, setSelYm] = useState(nowYm);
  const [aba, setAba] = useState<"lancamentos" | "graficos">("lancamentos");
  const ym = selYm;
  const [sy, sm] = ym.split("-").map(Number);
  const selIdx = sy * 12 + (sm - 1);
  const isCurrent = ym === nowYm;
  const dim = daysInMonth(sy, sm - 1);
  // Mês passado: todos os dias já passaram. Mês futuro: nenhum ainda.
  const today = isCurrent ? now.getDate() : ym < nowYm ? dim + 1 : 0;

  const allMonthExpenses = useMemo(() => {
    const out: {
      id: string;
      date: string;
      amount: number;
      desc: string;
      category: string;
      method?: PaymentMethod;
      note?: string;
    }[] = [];
    for (const [k, d] of Object.entries(days)) {
      if (!k.startsWith(ym)) continue;
      for (const e of d.expenses) {
        out.push({
          id: e.id,
          date: k,
          amount: Number(e.amount) || 0,
          desc: e.desc,
          category: e.category || "Outros",
          method: e.method,
          note: e.note,
        });
      }
    }
    return out;
  }, [days, ym]);
  // O que foi pago com voucher (Caju) fica separado do seu dinheiro.
  const monthExpenses = allMonthExpenses.filter((e) => e.method !== "vale");
  const voucherMonthExpenses = allMonthExpenses.filter((e) => e.method === "vale");

  const spentToDate = monthExpenses
    .filter((e) => Number(e.date.slice(8, 10)) <= today)
    .reduce((s, e) => s + e.amount, 0);
  const spentBeforeToday = monthExpenses
    .filter((e) => Number(e.date.slice(8, 10)) < today)
    .reduce((s, e) => s + e.amount, 0);
  const spentToday = spentToDate - spentBeforeToday;

  const fixedTotal = settings.fixedExpenses.reduce(
    (s, f) => s + (Number(f.amount) || 0),
    0,
  );

  // Parcelas ativas no mês atual
  const installmentsList = settings.installments ?? [];
  const activeInstallments = installmentsList
    .map((it) => {
      const [sy, sm] = it.startMonth.split("-").map(Number);
      const startIdx = sy * 12 + (sm - 1);
      const currentIdx = selIdx;
      const parcelNumber = currentIdx - startIdx + 1; // 1-based
      const perInstallment =
        it.installments > 0 ? it.totalAmount / it.installments : 0;
      const active = parcelNumber >= 1 && parcelNumber <= it.installments;
      return { ...it, parcelNumber, perInstallment, active };
    })
    .filter((it) => it.active);
  const installmentsMonthTotal = activeInstallments.reduce(
    (s, it) => s + it.perInstallment,
    0,
  );
  // Esconde as parcelas já quitadas (que terminaram antes do mês atual)
  const ongoingInstallments = installmentsList.filter((it) => {
    const { parcel, total } = parcelaNoMes(it, ym);
    return parcel <= total;
  });

  const { entries: incomeEntries, missingTable: incomeTableMissing } = useIncomeEntries();
  const showVoucher = useShowVoucher();
  const { all: categoryOptions } = useExpenseCategories();
  const paymentOptions = showVoucher ? PAYMENT_METHODS : PAYMENT_METHODS.filter((m) => m.key !== "vale");
  const monthIncome = incomeEntries
    .filter((e) => e.date.startsWith(ym) && e.type !== "beneficio")
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  // ---- Caju / voucher: saldo próprio, acumulado desde o começo ----
  const voucherIn = incomeEntries.filter((e) => e.type === "beneficio");
  const voucherSpentAll = Object.values(days)
    .flatMap((d) => d.expenses)
    .filter((e) => e.method === "vale")
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const voucherReceivedAll = voucherIn.reduce((sum, e) => sum + e.amount, 0);
  const voucherBalance = Math.round((voucherReceivedAll - voucherSpentAll) * 100) / 100;
  const voucherMonthIn = voucherIn.filter((e) => e.date.startsWith(ym)).reduce((sum, e) => sum + e.amount, 0);
  const voucherMonthOut = voucherMonthExpenses.reduce((sum, e) => sum + e.amount, 0);
  const extractIncome = monthIncome.reduce((s, e) => s + e.amount, 0);
  const incomeTotal = settings.income + extractIncome;

  const disposable = Math.max(
    0,
    incomeTotal - settings.saved - fixedTotal - installmentsMonthTotal,
  );

  const perDay = dim > 0 ? disposable / dim : 0;
  // Média para o resto do mês: o que sobrou (sem contar hoje) dividido pelos dias de hoje até o fim.
  const daysLeft = isCurrent ? dim - today + 1 : 0;
  const avgRestOfMonth = daysLeft > 0 ? (disposable - spentBeforeToday) / daysLeft : 0;
  const allowedToDate = perDay * today;
  const rollingBalance = allowedToDate - spentToDate; // positive = sobra; saldo extra para hoje
  const availableToday = perDay + (allowedToDate - perDay - spentBeforeToday);
  // simplified: availableToday = perDay * today - spentBeforeToday
  const totalAvailableToday = Math.max(
    0,
    perDay * today - spentBeforeToday,
  );

  const monthSpent = monthExpenses.reduce((s, e) => s + e.amount, 0);
  const totalMonthSpent = monthSpent + fixedTotal + installmentsMonthTotal;
  const byCategory = (() => {
    const m: Record<string, number> = {};
    const add = (c: string | undefined, v: number) => {
      const k = c || "Outros";
      m[k] = (m[k] || 0) + v;
    };
    monthExpenses.forEach((e) => add(e.category, e.amount));
    settings.fixedExpenses.forEach((f) => add(f.category, Number(f.amount) || 0));
    activeInstallments.forEach((it) => add(it.category, it.perInstallment));
    return Object.entries(m)
      .filter(([, v]) => v > 0)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  })();
  const monthPct = disposable > 0 ? (monthSpent / disposable) * 100 : 0;

  // forms
  const [income, setIncome] = useState(String(settings.income));
  const [saved, setSaved] = useState(String(settings.saved));
  const [fxDesc, setFxDesc] = useState("");
  const [fxAmount, setFxAmount] = useState("");
  const [fxCat, setFxCat] = useState<ExpenseCategory>("Outros");
  const [inDesc, setInDesc] = useState("");
  const [inTotal, setInTotal] = useState("");
  const [inCount, setInCount] = useState("");
  const [inStart, setInStart] = useState(ym);
  const [inCat, setInCat] = useState<ExpenseCategory>("Outros");

  const [confirmation, setConfirmation] = useState(false);

  const topPixAll = useMemo(
    () =>
      topPixRecipients(
        Object.values(days).flatMap((d) => d.expenses).map((e) => ({
          desc: e.desc,
          amount: Number(e.amount) || 0,
          method: e.method,
        })),
      ),
    [days],
  );

  // Gráficos: meses escolhidos pela pessoa (começa no mês atual).
  const [chartMonths, setChartMonths] = useState<string[]>([nowYm]);
  const chartSet = useMemo(() => new Set(chartMonths), [chartMonths]);

  const monthRows = useMemo(
    () =>
      buildMonthRows({
        days,
        incomeEntries,
        fixedExpenses: settings.fixedExpenses,
        installments: installmentsList,
        income: settings.income,
        currentYm: nowYm,
      }),
    [days, incomeEntries, settings.fixedExpenses, installmentsList, settings.income, nowYm],
  );

  const chartRows = useMemo(() => monthRows.filter((r) => chartSet.has(r.ym)), [monthRows, chartSet]);
  const chartCategories = useMemo(() => {
    const m: Record<string, number> = {};
    for (const r of chartRows) for (const [k, v] of Object.entries(r.categorias)) m[k] = (m[k] || 0) + v;
    return Object.entries(m)
      .filter(([, v]) => v > 0)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [chartRows]);
  const chartTotal = chartRows.reduce((s, r) => s + r.gastos, 0);
  const chartTopPix = useMemo(
    () =>
      topPixRecipients(
        Object.entries(days)
          .filter(([k]) => chartSet.has(k.slice(0, 7)))
          .flatMap(([, d]) => d.expenses)
          .map((e) => ({ desc: e.desc, amount: Number(e.amount) || 0, method: e.method })),
      ),
    [days, chartSet],
  );

  // Clique numa categoria do gráfico: lista todos os lançamentos dela nos meses escolhidos.
  const [catSel, setCatSel] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (catSel) detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [catSel]);
  const catItems = useMemo(() => {
    if (!catSel) return [];
    const out: { key: string; date: string; desc: string; amount: number; tipo: "compra" | "fixo" | "parcela" }[] = [];
    for (const [k, d] of Object.entries(days)) {
      if (!chartSet.has(k.slice(0, 7))) continue;
      for (const e of d.expenses) {
        if (e.method === "vale") continue;
        if ((e.category || "Outros") !== catSel) continue;
        out.push({ key: `c-${e.id}`, date: k, desc: e.desc, amount: Number(e.amount) || 0, tipo: "compra" });
      }
    }
    for (const m of chartMonths) {
      const idx = ymIndex(m);
      for (const f of settings.fixedExpenses) {
        if ((f.category || "Outros") !== catSel) continue;
        out.push({ key: `f-${m}-${f.id}`, date: `${m}-01`, desc: f.desc, amount: Number(f.amount) || 0, tipo: "fixo" });
      }
      for (const it of installmentsList) {
        if ((it.category || "Outros") !== catSel) continue;
        const parcel = idx - ymIndex(it.startMonth) + 1;
        if (parcel < 1 || parcel > it.installments) continue;
        const perInst = it.installments > 0 ? it.totalAmount / it.installments : 0;
        const pn = parcelaNoMes(it, m);
        out.push({ key: `p-${m}-${it.id}`, date: `${m}-01`, desc: `${it.desc} · parcela ${pn.parcel}/${pn.total}`, amount: perInst, tipo: "parcela" });
      }
    }
    return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, [catSel, days, chartSet, chartMonths, settings.fixedExpenses, installmentsList]);

  // Parcelas já lançadas com "Outros" seguem a categoria da compra parcelada (quando ela tem uma).
  useEffect(() => {
    for (const it of installmentsList) {
      if (!it.category || it.category === "Outros") continue;
      const valorParcela = it.installments > 0 ? it.totalAmount / it.installments : 0;
      for (const [key, d] of Object.entries(days)) {
        for (const e of d.expenses) {
          const mesmaCompra =
            e.desc.trim().toLowerCase() === it.desc.trim().toLowerCase() &&
            Math.abs((Number(e.amount) || 0) - valorParcela) < 0.01;
          if (mesmaCompra && e.category === "Outros") actions.updateExpense(key, e.id, { category: it.category });
        }
      }
    }
  }, [settings.installments, days]);

  function saveTotals(e: React.FormEvent) {
    e.preventDefault();
    actions.updateSettings({
      income: Number(income) || 0,
      saved: Number(saved) || 0,
    });
    setConfirmation(true);
    setTimeout(() => setConfirmation(false), 1500);
  }
  function addFixed() {
    if (!fxDesc.trim() || !fxAmount) return;
    const next: FixedExpense = {
      id: crypto.randomUUID(),
      desc: fxDesc.trim(),
      amount: Number(fxAmount) || 0,
      category: fxCat,
    };
    actions.updateSettings({
      fixedExpenses: [...settings.fixedExpenses, next],
    });
    setFxDesc("");
    setFxAmount("");
    setFxCat("Outros");
  }
  function removeFixed(id: string) {
    actions.updateSettings({
      fixedExpenses: settings.fixedExpenses.filter((f) => f.id !== id),
    });
  }
  function addInstallment() {
    if (!inDesc.trim() || !inTotal || !inCount) return;
    const count = Math.max(1, Math.floor(Number(inCount) || 1));
    const next: Installment = {
      id: crypto.randomUUID(),
      desc: inDesc.trim(),
      totalAmount: Number(inTotal) || 0,
      installments: count,
      startMonth: inStart || ym,
      category: inCat,
      inicio: inStart || ym,
      parcelasTotal: count,
    };
    actions.updateSettings({
      installments: [...installmentsList, next],
    });
    setInDesc("");
    setInTotal("");
    setInCount("");
    setInStart(ym);
    setInCat("Outros");
  }
  function removeInstallment(id: string) {
    actions.updateSettings({
      installments: installmentsList.filter((i) => i.id !== id),
    });
  }




  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto px-5 md:px-10 py-8 md:py-12">
        <header className="mb-8">
          <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--pink)] font-medium">
            Controle mensal
          </p>
          <h1 className="font-serif text-3xl md:text-5xl mt-2">Finanças</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-label="Mês anterior"
              onClick={() => setSelYm(shiftYm(ym, -1))}
              className="rounded-full p-1.5 hover:bg-[color:var(--pink-bg)]/60"
            >
              <ChevronLeft size={18} />
            </button>
            <p className="text-sm min-w-[11rem] text-center first-letter:uppercase">{ymLabel(ym)}</p>
            <button
              type="button"
              aria-label="Próximo mês"
              onClick={() => setSelYm(shiftYm(ym, 1))}
              className="rounded-full p-1.5 hover:bg-[color:var(--pink-bg)]/60"
            >
              <ChevronRight size={18} />
            </button>
            {!isCurrent && (
              <button
                type="button"
                onClick={() => setSelYm(nowYm)}
                className="ml-1 text-xs underline text-[color:var(--strawberry)]"
              >
                voltar para este mês
              </button>
            )}
          </div>
        </header>

        <Tabs value={aba} onValueChange={(v) => setAba(v as "lancamentos" | "graficos")} className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="lancamentos">Lançamentos</TabsTrigger>
            <TabsTrigger value="graficos">Gráficos</TabsTrigger>
          </TabsList>

          <TabsContent value="lancamentos" className="mt-0">
        {/* Hero — saldo do dia */}
        <div className="card-base border-l-pink p-6 md:p-8 mb-6">
          <p className="text-xs uppercase tracking-wider text-[color:var(--pink)] font-medium">
            {isCurrent ? "Você pode gastar hoje" : "Sobrou neste mês"}
          </p>
          <p
            className="font-serif text-5xl md:text-6xl mt-2"
            style={{
              color:
                (isCurrent ? totalAvailableToday - spentToday : disposable - monthSpent) >= 0
                  ? "var(--teal-deep)"
                  : "var(--pink)",
            }}
          >
            R$ {(isCurrent ? totalAvailableToday - spentToday : disposable - monthSpent).toFixed(2)}
          </p>
          {isCurrent && (
          <p className="text-sm text-muted-foreground mt-2">
            Limite diário base: <strong>R$ {perDay.toFixed(2)}</strong>
            {" · "}
            Saldo acumulado:{" "}
            <strong
              style={{
                color:
                  rollingBalance >= 0 ? "var(--teal-deep)" : "var(--pink)",
              }}
            >
              {rollingBalance >= 0 ? "+" : ""}R$ {rollingBalance.toFixed(2)}
            </strong>
          </p>
          )}

          {isCurrent && (
          <div className="mt-4 rounded-xl bg-[color:var(--matcha-pale)] px-4 py-3">
            <p className="text-xs uppercase tracking-wider text-[color:var(--matcha-deep)] font-medium">
              Média por dia até o fim do mês
            </p>
            <p className="mt-1">
              <span
                className="font-serif text-3xl"
                style={{ color: avgRestOfMonth >= 0 ? "var(--matcha-deep)" : "var(--strawberry)" }}
              >
                R$ {avgRestOfMonth.toFixed(2)}
              </span>
              <span className="text-sm text-muted-foreground"> /dia</span>
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {daysLeft === 1 ? "Hoje é o último dia do mês." : `Para os ${daysLeft} dias de hoje até o dia ${dim}.`}
            </p>
          </div>
          )}

          <div className="mt-5">
            <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
              <span>Mês: R$ {monthSpent.toFixed(2)}</span>
              <span>Disponível: R$ {disposable.toFixed(2)}</span>
            </div>
            <Progress value={monthPct} color="pink" />
          </div>
        </div>

        {showVoucher && (
        <CajuCard
          balance={voucherBalance}
          monthIn={voucherMonthIn}
          monthOut={voucherMonthOut}
          onAdjust={(real) => {
            const diff = Math.round((real - voucherBalance) * 100) / 100;
            if (!diff) return;
            const d = todayKey();
            if (diff > 0) addIncome({ desc: "Ajuste de saldo do Caju", amount: diff, type: "beneficio", date: d });
            else
              actions.addExpense(d, {
                desc: "Ajuste de saldo do Caju",
                amount: -diff,
                category: "Outros",
                method: "vale",
              });
          }}
        />
        )}

        {/* Total geral gasto no mês */}
        <div className="card-base border-l-pink-soft p-5 md:p-6 mb-6">
          <p className="text-xs uppercase tracking-wider text-[color:var(--pink)] font-medium">
            Total gasto no mês
          </p>
          <p className="font-serif text-4xl md:text-5xl mt-1">
            R$ {totalMonthSpent.toFixed(2)}
          </p>
          <p className="text-sm text-muted-foreground mt-2">
            Gastos do dia a dia R$ {monthSpent.toFixed(2)} · Fixos R${" "}
            {fixedTotal.toFixed(2)} · Parcelas R${" "}
            {installmentsMonthTotal.toFixed(2)}
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <KPI
            label="Ganhei"
            value={`R$ ${incomeTotal.toFixed(2)}`}
            icon={<TrendingUp size={14} />}
            color="var(--teal-deep)"
          />
          <KPI
            label="Guardei"
            value={`R$ ${settings.saved.toFixed(2)}`}
            icon={<PiggyBank size={14} />}
            color="var(--teal)"
          />
          <KPI
            label="Gastos fixos"
            value={`R$ ${fixedTotal.toFixed(2)}`}
            icon={<TrendingDown size={14} />}
            color="var(--pink)"
          />
          <KPI
            label="Parcelas do mês"
            value={`R$ ${installmentsMonthTotal.toFixed(2)}`}
            icon={<CreditCard size={14} />}
            color="var(--pink)"
          />
        </div>


        <div className="grid md:grid-cols-2 gap-5">
          {/* Receita / Reserva */}
          <section className="card-base border-l-teal-deep p-5 md:p-6">
            <header className="flex items-center gap-2 mb-4">
              <Wallet size={18} className="text-[color:var(--teal-deep)]" />
              <h2 className="font-serif text-xl md:text-2xl">{isCurrent ? "Mês atual" : "Renda deste mês"}</h2>
            </header>
            {!isCurrent && (
              <p className="text-xs text-muted-foreground mb-3">
                A renda digitada aqui vale só para o mês atual. Para meses passados, use as entradas lançadas abaixo.
              </p>
            )}
            <fieldset disabled={!isCurrent} className="contents">
            <form onSubmit={saveTotals} className="space-y-3">
              <label className="block">
                <span className="text-xs uppercase tracking-wide text-muted-foreground">
                  Quanto ganhei (R$)
                </span>
                {extractIncome > 0 && (
                  <span className="block text-xs text-muted-foreground mt-0.5">
                    Além disso, R$ {extractIncome.toFixed(2)} vieram do extrato. Digite aqui só o que não está lá.
                  </span>
                )}
                <input
                  type="number"
                  step="0.01"
                  value={income}
                  onChange={(e) => setIncome(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs uppercase tracking-wide text-muted-foreground">
                  Quanto guardei (R$)
                </span>
                <input
                  type="number"
                  step="0.01"
                  value={saved}
                  onChange={(e) => setSaved(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-md bg-[color:var(--pink)] text-white px-3 py-2 text-sm font-medium hover:opacity-90"
                >
                  <Save size={14} /> Salvar
                </button>
                {confirmation && (
                  <span className="text-xs text-[color:var(--teal-deep)]">
                    Salvo ✓
                  </span>
                )}
              </div>
            </form>
            </fieldset>
          </section>

          {/* Gastos fixos */}
          <section className="card-base border-l-pink-soft p-5 md:p-6">
            <header className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingDown
                  size={18}
                  className="text-[color:var(--pink)]"
                />
                <h2 className="font-serif text-xl md:text-2xl">Gastos fixos</h2>
              </div>
              <span className="text-sm font-medium text-[color:var(--pink)]">
                R$ {fixedTotal.toFixed(2)}
              </span>
            </header>
            <ul className="divide-y divide-border mb-3">
              {settings.fixedExpenses.length === 0 && (
                <li className="text-sm text-muted-foreground py-2">
                  Nenhum gasto fixo cadastrado.
                </li>
              )}
              {settings.fixedExpenses.map((f) => {
                const Icon = categoryIcon(f.category);
                return (
                  <li
                    key={f.id}
                    className="flex items-center gap-3 py-2.5 group"
                  >
                    <span className="grid place-items-center h-8 w-8 rounded-full bg-[color:var(--pink-light)] text-[color:var(--pink)] shrink-0">
                      <Icon size={14} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm truncate">{f.desc}</p>
                      {f.category && (
                        <p className="text-xs text-muted-foreground">
                          {f.category}
                        </p>
                      )}
                    </div>
                    <span className="text-sm font-medium">
                      R$ {f.amount.toFixed(2)}
                    </span>
                    <button
                      onClick={() => removeFixed(f.id)}
                      className="p-2 -m-1 rounded-full can-hover:opacity-0 can-hover:group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                      aria-label="Remover"
                    >
                      <Trash2 size={18} />
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_110px_auto_auto] gap-2">
              <input
                value={fxDesc}
                onChange={(e) => setFxDesc(e.target.value)}
                placeholder="Aluguel, internet…"
                className="rounded-md border border-input bg-background px-3 py-2 text-sm min-w-0"
              />
              <input
                type="number"
                step="0.01"
                value={fxAmount}
                onChange={(e) => setFxAmount(e.target.value)}
                placeholder="R$"
                className="rounded-md border border-input bg-background px-3 py-2 text-sm min-w-0"
              />
              <select
                value={fxCat}
                onChange={(e) => setFxCat(e.target.value as ExpenseCategory)}
                className="rounded-md border border-input bg-background px-2 py-2 text-sm min-w-0"
              >
                {categoryOptions.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <button
                onClick={addFixed}
                className="inline-flex items-center justify-center gap-1 rounded-md bg-[color:var(--pink)] text-white px-3 py-2 text-sm font-medium hover:opacity-90"
              >
                <Plus size={15} />
              </button>
            </div>
          </section>
        </div>

        {/* Compras parceladas */}
        <section className="card-base border-l-pink p-5 md:p-6 mt-5">
          <header className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CreditCard size={18} className="text-[color:var(--pink)]" />
              <h2 className="font-serif text-xl md:text-2xl">Compras parceladas</h2>
            </div>
            <span className="text-sm font-medium text-[color:var(--pink)]">
              R$ {installmentsMonthTotal.toFixed(2)} / mês
            </span>
          </header>

          <ul className="divide-y divide-border mb-4">
            {ongoingInstallments.length === 0 && (
              <li className="text-sm text-muted-foreground py-2">
                {installmentsList.length === 0
                  ? "Nenhuma compra parcelada cadastrada."
                  : "Nenhuma parcela em andamento neste mês."}
              </li>
            )}
            {ongoingInstallments.map((it) => {
              const { parcel, total, inicio } = parcelaNoMes(it, ym);
              const perInst =
                it.installments > 0 ? it.totalAmount / it.installments : 0;
              const current = Math.min(Math.max(parcel, 0), total);
              const finished = parcel > total;
              const notStarted = parcel < 1;
              const Icon = categoryIcon(it.category);
              return (
                <li
                  key={it.id}
                  className="flex items-center gap-3 py-2.5 group"
                >
                  <span className="grid place-items-center h-8 w-8 rounded-full bg-[color:var(--pink-light)] text-[color:var(--pink)] shrink-0">
                    <Icon size={14} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate">{it.desc}</p>
                    <label className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[color:var(--matcha-pale)] pl-2 pr-1 py-0.5 text-xs text-[color:var(--matcha-deep)]">
                      <select
                        value={it.category ?? "Outros"}
                        onChange={(ev) => {
                          const cat = ev.target.value as ExpenseCategory;
                          actions.updateSettings({
                            installments: installmentsList.map((x) => (x.id === it.id ? { ...x, category: cat } : x)),
                          });
                          // As parcelas já lançadas (ex.: a deste mês) seguem a mesma categoria.
                          const valorParcela = it.installments > 0 ? it.totalAmount / it.installments : 0;
                          for (const [key, d] of Object.entries(days)) {
                            for (const e of d.expenses) {
                              const mesmaCompra =
                                e.desc.trim().toLowerCase() === it.desc.trim().toLowerCase() &&
                                Math.abs((Number(e.amount) || 0) - valorParcela) < 0.01;
                              if (mesmaCompra && e.category !== cat) actions.updateExpense(key, e.id, { category: cat });
                            }
                          }
                        }}
                        className="bg-transparent outline-none cursor-pointer pr-1"
                        aria-label={`Categoria de ${it.desc}`}
                      >
                        {[...categoryOptions, ...(it.category && !categoryOptions.includes(it.category) ? [it.category] : [])].map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                    <p className="text-xs text-muted-foreground">
                      R$ {perInst.toFixed(2)} por mês · começou em {ymShort(inicio)} ·{" "}
                      {notStarted
                        ? `começa em ${ymShort(it.startMonth)}`
                        : finished
                          ? "quitada"
                          : `parcela ${current}/${total}`}
                    </p>
                  </div>
                  <span className="text-sm font-medium">
                    R$ {perInst.toFixed(2)}
                  </span>
                  <button
                    onClick={() => removeInstallment(it.id)}
                    className="p-2 -m-1 rounded-full can-hover:opacity-0 can-hover:group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                    aria-label="Remover"
                  >
                    <Trash2 size={18} />
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_110px_90px_130px_auto_auto] gap-2">
            <input
              value={inDesc}
              onChange={(e) => setInDesc(e.target.value)}
              placeholder="Notebook, sofá…"
              className="rounded-md border border-input bg-background px-3 py-2 text-sm min-w-0"
            />
            <input
              type="number"
              step="0.01"
              value={inTotal}
              onChange={(e) => setInTotal(e.target.value)}
              placeholder="Total R$"
              className="rounded-md border border-input bg-background px-3 py-2 text-sm min-w-0"
            />
            <input
              type="number"
              min="1"
              value={inCount}
              onChange={(e) => setInCount(e.target.value)}
              placeholder="Parcelas"
              className="rounded-md border border-input bg-background px-3 py-2 text-sm min-w-0"
            />
            <input
              type="month"
              value={inStart}
              onChange={(e) => setInStart(e.target.value)}
              className="rounded-md border border-input bg-background px-3 py-2 text-sm min-w-0"
            />
            <select
              value={inCat}
              onChange={(e) => setInCat(e.target.value as ExpenseCategory)}
              className="rounded-md border border-input bg-background px-2 py-2 text-sm min-w-0"
            >
              {categoryOptions.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <button
              onClick={addInstallment}
              className="inline-flex items-center justify-center gap-1 rounded-md bg-[color:var(--pink)] text-white px-3 py-2 text-sm font-medium hover:opacity-90"
            >
              <Plus size={15} />
            </button>
          </div>
        </section>


        {/* Entradas do mês */}
        <section className="card-base border-l-teal-deep p-5 md:p-6 mt-5">
          <header className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-xl md:text-2xl">Entradas do mês</h2>
            <span className="text-sm font-medium text-[color:var(--matcha-deep)]">
              + R$ {extractIncome.toFixed(2)}
            </span>
          </header>
          {incomeTableMissing ? (
            <p className="text-sm text-muted-foreground">
              Falta um passo no Lovable: peça no chat “aplique a migration entradas da pasta supabase/migrations”.
            </p>
          ) : monthIncome.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Envie seu extrato pelo botão do microfone (aba <strong>Extrato</strong>) ou diga “recebi 500 de freela”.
            </p>
          ) : (
            <ul className="divide-y divide-border max-h-72 overflow-y-auto" data-no-swipe>
              {monthIncome.map((e) => (
                <li key={e.id} className="group flex items-center gap-3 py-2.5 text-sm">
                  <span className="text-xs text-muted-foreground w-12 tabular-nums shrink-0">
                    {e.date.slice(8, 10)}/{e.date.slice(5, 7)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="truncate">{e.desc}</p>
                    <p className="text-xs text-muted-foreground">{incomeLabel(e.type)}</p>
                  </div>
                  <span className="font-medium whitespace-nowrap text-[color:var(--matcha-deep)]">
                    + R$ {e.amount.toFixed(2)}
                  </span>
                  <button
                    onClick={() => removeIncome(e.id)}
                    className="p-2 -m-1 rounded-full text-muted-foreground hover:text-destructive can-hover:opacity-0 can-hover:group-hover:opacity-100"
                    aria-label={`Remover ${e.desc}`}
                  >
                    <Trash2 size={18} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Gastos do mês */}
        <section className="card-base border-l-teal p-5 md:p-6 mt-5">
          <header className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-xl md:text-2xl">Gastos do mês</h2>
            <span className="text-sm text-muted-foreground">
              {allMonthExpenses.length} lançamento
              {allMonthExpenses.length === 1 ? "" : "s"}
            </span>
          </header>
          {allMonthExpenses.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {[...paymentOptions, { key: undefined, label: "Não informado" }].map((m) => {
                const total = allMonthExpenses
                  .filter((e) => e.method === m.key)
                  .reduce((sum, e) => sum + e.amount, 0);
                if (!total) return null;
                return (
                  <span
                    key={m.label}
                    className="rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground"
                  >
                    {m.label}: <b className="text-foreground">R$ {total.toFixed(2)}</b>
                  </span>
                );
              })}
            </div>
          )}
          {allMonthExpenses.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Registre seus gastos diários na aba <strong>Hoje</strong>.
            </p>
          ) : (
            <ul className="divide-y divide-border max-h-[28rem] overflow-y-auto" data-no-swipe>
              {[...allMonthExpenses]
                .sort((a, b) => (a.date < b.date ? 1 : -1))
                .map((e) => {
                  const Icon = categoryIcon(e.category as ExpenseCategory);
                  return (
                    <li key={e.id} className="group flex items-center gap-3 py-2.5 text-sm">
                      <span className="text-xs text-muted-foreground w-12 tabular-nums shrink-0">
                        {e.date.slice(8, 10)}/{e.date.slice(5, 7)}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="truncate">{e.desc}</p>
                        <label className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[color:var(--matcha-pale)] pl-2 pr-1 py-0.5 text-xs text-[color:var(--matcha-deep)]">
                          <Icon size={12} />
                          <select
                            value={e.category}
                            onChange={(ev) =>
                              actions.updateExpense(e.date, e.id, {
                                category: ev.target.value as ExpenseCategory,
                              })
                            }
                            className="bg-transparent outline-none cursor-pointer pr-1"
                            aria-label={`Categoria de ${e.desc}`}
                          >
                            {[...categoryOptions, ...(categoryOptions.includes(e.category) ? [] : [e.category])].map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="mt-1 ml-1.5 inline-flex items-center rounded-full bg-[color:var(--strawberry-pale)] px-2 py-0.5 text-xs text-[color:var(--strawberry)]">
                          <select
                            value={e.method ?? ""}
                            onChange={(ev) =>
                              actions.updateExpense(e.date, e.id, {
                                method: (ev.target.value || undefined) as PaymentMethod | undefined,
                              })
                            }
                            className="bg-transparent outline-none cursor-pointer"
                            aria-label={`Forma de pagamento de ${e.desc}`}
                          >
                            <option value="">Como pagou?</option>
                            {paymentOptions.map((m) => (
                              <option key={m.key} value={m.key}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <input
                          key={`${e.id}-${e.note ?? ""}`}
                          defaultValue={e.note ?? ""}
                          placeholder="Adicionar nota"
                          aria-label={`Nota de ${e.desc}`}
                          onBlur={(ev) => {
                            const v = ev.target.value.trim();
                            if (v !== (e.note ?? "")) actions.updateExpense(e.date, e.id, { note: v || undefined });
                          }}
                          className="mt-1 block w-full bg-transparent text-xs text-muted-foreground outline-none border-b border-transparent focus:border-[color:var(--matcha-soft)] placeholder:text-muted-foreground/60"
                        />
                      </div>
                      <span className="font-medium whitespace-nowrap">R$ {e.amount.toFixed(2)}</span>
                      <button
                        onClick={() => actions.removeExpense(e.date, e.id)}
                        className="p-2 -m-1 rounded-full text-muted-foreground hover:text-destructive can-hover:opacity-0 can-hover:group-hover:opacity-100"
                        aria-label={`Remover ${e.desc}`}
                      >
                        <Trash2 size={18} />
                      </button>
                    </li>
                  );
                })}
            </ul>
          )}
        </section>
          </TabsContent>

          <TabsContent value="graficos" className="mt-0">
        <MonthPicker
          months={monthRows.map((r) => r.ym)}
          selected={chartMonths}
          onChange={setChartMonths}
        />

        <CategoryPie data={chartCategories} total={chartTotal} selected={catSel} onSelect={setCatSel} />
        {catSel && (
          <div ref={detailRef} className="scroll-mt-6">
            <CategoryDetail name={catSel} items={catItems} onClose={() => setCatSel(null)} />
          </div>
        )}

        <TopPix month={chartTopPix} all={topPixAll} />

        <MonthsSummary
          rows={chartRows}
          selectedYm={ym}
          onSelect={setSelYm}
          showVoucher={showVoucher}
        />

          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}

function MonthPicker({
  months,
  selected,
  onChange,
}: {
  months: string[];
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const allOn = months.length > 0 && months.every((m) => selected.includes(m));
  function toggle(ym: string) {
    if (selected.includes(ym)) {
      if (selected.length > 1) onChange(selected.filter((m) => m !== ym));
    } else {
      onChange([...selected, ym]);
    }
  }
  return (
    <div className="card-base p-4 md:p-5 mb-6">
      <div className="flex items-center justify-between gap-2 mb-3">
        <p className="text-sm font-medium">Meses no gráfico</p>
        <button
          type="button"
          onClick={() => onChange(allOn ? months.slice(0, 1) : [...months])}
          className="text-xs underline text-[color:var(--matcha-deep)]"
        >
          {allOn ? "só o mais recente" : "todos"}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {months.map((ym) => {
          const on = selected.includes(ym);
          return (
            <button
              key={ym}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(ym)}
              className={`rounded-full px-3 py-1 text-xs border transition-colors ${
                on
                  ? "bg-[color:var(--strawberry-pale)] border-[color:var(--strawberry)] text-foreground"
                  : "border-border text-muted-foreground"
              }`}
            >
              {ymShort(ym)}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground mt-3">
        {selected.length} {selected.length === 1 ? "mês escolhido" : "meses escolhidos"}. Toque para marcar ou
        desmarcar; pelo menos um fica marcado.
      </p>
    </div>
  );
}

function CajuCard({
  balance,
  monthIn,
  monthOut,
  onAdjust,
}: {
  balance: number;
  monthIn: number;
  monthOut: number;
  onAdjust: (realBalance: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [real, setReal] = useState("");
  const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  return (
    <div className="card-base border-l-teal p-5 md:p-6 mb-6 bg-[color:var(--matcha-pale)]/40">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-[color:var(--matcha-deep)] font-medium">
            Saldo do Caju (voucher)
          </p>
          <p
            className="font-serif text-4xl mt-2"
            style={{ color: balance >= 0 ? "var(--matcha-deep)" : "var(--strawberry)" }}
          >
            {brl(balance)}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Este mês: entrou <b className="text-foreground">{brl(monthIn)}</b> · gastou{" "}
            <b className="text-foreground">{brl(monthOut)}</b>
          </p>
        </div>
        <button
          onClick={() => setEditing((v) => !v)}
          className="rounded-full border border-[color:var(--matcha)] px-3 py-1.5 text-xs text-[color:var(--matcha-deep)]"
        >
          Ajustar saldo
        </button>
      </div>
      {editing && (
        <form
          className="mt-4 flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const v = Number(real.replace(",", "."));
            if (Number.isNaN(v)) return;
            onAdjust(v);
            setEditing(false);
            setReal("");
          }}
        >
          <span className="text-sm text-muted-foreground">Saldo que aparece no app do Caju:</span>
          <input
            inputMode="decimal"
            value={real}
            onChange={(e) => setReal(e.target.value)}
            placeholder="R$"
            className="w-32 rounded-md border border-input bg-background px-3 py-2 text-sm"
          />
          <button className="rounded-full bg-[color:var(--matcha-deep)] text-white px-4 py-2 text-sm">Salvar</button>
        </form>
      )}
      <p className="text-xs text-muted-foreground mt-3">
        Compras no voucher e o crédito do benefício não entram no “Você pode gastar hoje” nem no total do mês.
      </p>
    </div>
  );
}

function KPI({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className="card-base p-4">
      <div
        className="flex items-center gap-1.5 text-xs uppercase tracking-wider font-medium"
        style={{ color }}
      >
        {icon}
        {label}
      </div>
      <p className="font-serif text-2xl mt-1">{value}</p>
    </div>
  );
}

const PIE_COLORS = [
  "var(--pink)",
  "var(--teal)",
  "var(--pink-soft)",
  "var(--teal-deep)",
  "var(--teal-soft)",
  "var(--matcha-soft)",
  "#8E3F55",
  "#6E8A4C",
  "#D98BA0",
];

// Lista de todos os lançamentos da categoria escolhida no gráfico.
function CategoryDetail({
  name,
  items,
  onClose,
}: {
  name: string;
  items: { key: string; date: string; desc: string; amount: number; tipo: "compra" | "fixo" | "parcela" }[];
  onClose: () => void;
}) {
  const total = items.reduce((s, i) => s + i.amount, 0);
  const TIPO: Record<string, string> = { compra: "compra", fixo: "fixo", parcela: "parcela" };
  return (
    <section className="card-base border-l-teal p-5 md:p-6 mb-6">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-[color:var(--teal-deep)] font-medium">Lançamentos</p>
          <h3 className="font-serif text-xl mt-0.5">{name}</h3>
        </div>
        <div className="text-right">
          <p className="font-serif text-2xl">R$ {total.toFixed(2)}</p>
          <button type="button" onClick={onClose} className="text-xs underline text-muted-foreground">
            fechar
          </button>
        </div>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum lançamento desta categoria nos meses escolhidos.</p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((i) => (
            <li key={i.key} className="flex items-center gap-3 py-2 text-sm">
              <span className="text-xs text-muted-foreground w-14 tabular-nums shrink-0">
                {i.tipo === "compra" ? `${i.date.slice(8, 10)}/${i.date.slice(5, 7)}` : ymShort(i.date.slice(0, 7))}
              </span>
              <span className="flex-1 min-w-0 truncate">{i.desc}</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground shrink-0">{TIPO[i.tipo]}</span>
              <span className="font-medium whitespace-nowrap">R$ {i.amount.toFixed(2)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CategoryPie({
  data,
  total,
  selected,
  onSelect,
}: {
  data: { name: string; value: number }[];
  total: number;
  selected: string | null;
  onSelect: (name: string | null) => void;
}) {
  return (
    <div className="card-base border-l-teal p-5 md:p-6 mb-6">
      <p className="text-xs uppercase tracking-wider text-[color:var(--teal-deep)] font-medium mb-3">
        Gastos por categoria
      </p>
      {data.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum gasto neste mês.</p>
      ) : (
        <div className="grid sm:grid-cols-[220px_1fr] gap-4 items-center">
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={50}
                  outerRadius={95}
                  paddingAngle={2}
                  stroke="none"
                  onClick={(d: { name?: string }) => onSelect(selected === d?.name ? null : (d?.name ?? null))}
                  cursor="pointer"
                >
                  {data.map((_, i) => (
                    <Cell
                      key={i}
                      fill={PIE_COLORS[i % PIE_COLORS.length]}
                      opacity={selected && selected !== data[i].name ? 0.35 : 1}
                    />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => `R$ ${v.toFixed(2)}`} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="space-y-2">
            {data.map((d, i) => {
              const Icon = categoryIcon(d.name);
              const pct = total > 0 ? (d.value / total) * 100 : 0;
              return (
                <li key={d.name}>
                  <button
                    type="button"
                    onClick={() => onSelect(selected === d.name ? null : d.name)}
                    className={`w-full flex items-center gap-2 text-sm rounded-lg px-2 py-1 text-left hover:bg-[color:var(--matcha-pale)]/50 ${
                      selected === d.name ? "bg-[color:var(--matcha-pale)]" : ""
                    }`}
                  >
                    <span className="h-3 w-3 rounded-full shrink-0" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                    <Icon size={14} className="text-muted-foreground" />
                    <span className="flex-1">{d.name}</span>
                    <span className="text-muted-foreground text-xs">{pct.toFixed(0)}%</span>
                    <span className="font-medium w-24 text-right">R$ {d.value.toFixed(2)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
