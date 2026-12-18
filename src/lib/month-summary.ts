// Contas por mês para o painel "Resumo entre meses" e para o seletor de mês das Finanças.
// Tudo é calculado a partir dos dados já carregados: gastos por dia, entradas, fixos e parcelas.

export interface MonthSummaryInput {
  days: Record<string, { expenses: Array<{ amount: number | string; category?: string; method?: string }> }>;
  incomeEntries: Array<{ amount: number; type: string; date: string }>;
  fixedExpenses: Array<{ amount: number | string; category?: string }>;
  installments: Array<{ totalAmount: number; installments: number; startMonth: string; category?: string }>;
  // Renda digitada em "Mês atual": só existe para o mês atual.
  income: number;
  currentYm: string;
}

export interface MonthRow {
  ym: string;
  entradas: number; // renda do mês + entradas do extrato (sem o Caju)
  gastosDia: number; // gastos do dia a dia (sem o Caju)
  fixos: number;
  parcelas: number;
  gastos: number; // gastosDia + fixos + parcelas
  saldo: number; // entradas - gastos
  cajuRecebido: number;
  cajuGasto: number;
  categorias: Record<string, number>; // gastos do dia a dia + fixos + parcelas, por categoria
}

export function ymIndex(ym: string): number {
  const [y, m] = ym.split("-").map(Number);
  return y * 12 + (m - 1);
}

export function ymFromIndex(idx: number): string {
  const y = Math.floor(idx / 12);
  const m = (idx % 12) + 1;
  return `${y}-${String(m).padStart(2, "0")}`;
}

export function shiftYm(ym: string, delta: number): string {
  return ymFromIndex(ymIndex(ym) + delta);
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export function ymShort(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return `${MESES[m - 1]}/${String(y).slice(2)}`;
}

export function ymLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function emptyRow(ym: string): MonthRow {
  return {
    ym,
    entradas: 0,
    gastosDia: 0,
    fixos: 0,
    parcelas: 0,
    gastos: 0,
    saldo: 0,
    cajuRecebido: 0,
    cajuGasto: 0,
    categorias: {},
  };
}

// Devolve uma linha por mês, do primeiro mês com dados até o mês atual (mais recente primeiro).
export function buildMonthRows(input: MonthSummaryInput): MonthRow[] {
  const byYm = new Map<string, MonthRow>();
  const row = (ym: string) => {
    let r = byYm.get(ym);
    if (!r) {
      r = emptyRow(ym);
      byYm.set(ym, r);
    }
    return r;
  };
  let firstIdx = ymIndex(input.currentYm);

  for (const [key, day] of Object.entries(input.days)) {
    const ym = key.slice(0, 7);
    for (const e of day.expenses) {
      const amount = Number(e.amount) || 0;
      if (!amount) continue;
      const r = row(ym);
      firstIdx = Math.min(firstIdx, ymIndex(ym));
      if (e.method === "vale") {
        r.cajuGasto += amount;
      } else {
        r.gastosDia += amount;
        const c = e.category || "Outros";
        r.categorias[c] = (r.categorias[c] || 0) + amount;
      }
    }
  }

  for (const e of input.incomeEntries) {
    const ym = e.date.slice(0, 7);
    const r = row(ym);
    firstIdx = Math.min(firstIdx, ymIndex(ym));
    if (e.type === "beneficio") r.cajuRecebido += e.amount;
    else r.entradas += e.amount;
  }

  const fixedTotal = input.fixedExpenses.reduce((s, f) => s + (Number(f.amount) || 0), 0);
  const currentIdx = ymIndex(input.currentYm);
  const rows: MonthRow[] = [];

  for (let idx = firstIdx; idx <= currentIdx; idx++) {
    const ym = ymFromIndex(idx);
    const r = byYm.get(ym) ?? emptyRow(ym);
    if (ym === input.currentYm) r.entradas += input.income;
    r.fixos = fixedTotal;
    for (const f of input.fixedExpenses) {
      const c = f.category || "Outros";
      r.categorias[c] = (r.categorias[c] || 0) + (Number(f.amount) || 0);
    }
    r.parcelas = input.installments.reduce((s, it) => {
      if (!it.startMonth || it.installments <= 0) return s;
      const parcel = idx - ymIndex(it.startMonth) + 1;
      if (parcel < 1 || parcel > it.installments) return s;
      const value = it.totalAmount / it.installments;
      const c = it.category || "Outros";
      r.categorias[c] = (r.categorias[c] || 0) + value;
      return s + value;
    }, 0);
    r.entradas = round2(r.entradas);
    r.gastos = round2(r.gastosDia + r.fixos + r.parcelas);
    r.saldo = round2(r.entradas - r.gastos);
    r.cajuRecebido = round2(r.cajuRecebido);
    r.cajuGasto = round2(r.cajuGasto);
    r.gastosDia = round2(r.gastosDia);
    r.fixos = round2(r.fixos);
    r.parcelas = round2(r.parcelas);
    rows.push(r);
  }

  return rows.reverse();
}
