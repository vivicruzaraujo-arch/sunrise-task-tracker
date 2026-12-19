// Parcelas de compras parceladas numa fatura de cartão (ex.: "17/06 CLINICA LESTE PARC 06/06 ... R$ 1.433,33").
// São lidas por regra fixa, e não pela IA, porque a IA usaria a data da compra original.
import { ymFromIndex, ymIndex } from "@/lib/month-summary";
import type { Installment } from "@/lib/store";

// Parcela atual de uma compra no mês informado (usa o início da compra quando existir).
export function parcelaNoMes(it: Installment, ym: string): { parcel: number; total: number; inicio: string } {
  const hasInicio = !!it.inicio && !!it.parcelasTotal;
  const inicio = hasInicio ? (it.inicio as string) : it.startMonth;
  const total = hasInicio ? (it.parcelasTotal as number) : it.installments;
  return { parcel: ymIndex(ym) - ymIndex(inicio) + 1, total, inicio };
}

export interface ParcelaFatura {
  desc: string;
  amount: number; // valor desta parcela
  atual: number;
  total: number;
  line: string;
}

export interface FaturaParcelas {
  parcelas: ParcelaFatura[];
  restPages: string[]; // páginas sem as linhas de parcela, para a IA
  referencia: string | null; // vencimento da fatura, YYYY-MM-DD
}

// Data, descrição, "PARC a/b", cidade, "R$ valor" (sem sinal de menos, que seria crédito).
const LINE = /^\s*\d{2}\/\d{2}\s+(.+?)\s+PARC\s+(\d{1,2})\/(\d{1,2})\b.*?R\$\s*([\d.]+,\d{2})\s*$/;

export function parseFaturaParcelas(pages: string[]): FaturaParcelas {
  const venc = pages.join("\n").match(/Vencimento\s+(\d{2})\/(\d{2})\/(\d{4})/);
  const referencia = venc ? `${venc[3]}-${venc[2]}-${venc[1]}` : null;
  const parcelas: ParcelaFatura[] = [];
  const restPages = pages.map((page) =>
    page
      .split("\n")
      .filter((line) => {
        const m = line.match(LINE);
        if (!m) return true;
        parcelas.push({
          desc: m[1].trim().replace(/\s+/g, " "),
          atual: Number(m[2]),
          total: Number(m[3]),
          amount: Number(m[4].replace(/\./g, "").replace(",", ".")),
          line: line.trim(),
        });
        return false;
      })
      .join("\n"),
  );
  return { parcelas, restPages, referencia };
}

// Ao importar a fatura do mês M, cada parcela vira despesa de M. As parcelas futuras são
// recalculadas a partir dela: remove as compras parceladas antigas que cobrem M (já viraram
// despesa) e cria uma nova, a partir de M+1, só se ainda não houver uma cobrindo o fim da parcela.
export function reconcileInstallments(
  parcelas: Array<{ desc: string; amount: number; atual: number; total: number }>,
  ref: string,
  existing: Installment[],
): { remove: Set<string>; add: Installment[] } {
  const M = ymIndex(ref.slice(0, 7));
  const remove = new Set<string>();
  const add: Installment[] = [];
  const same = (i: Installment, p: { desc: string; amount: number }) =>
    i.desc === p.desc && Math.abs(i.totalAmount / i.installments - p.amount) < 0.01;
  const covers = (i: Installment, idx: number) => {
    const start = ymIndex(i.startMonth);
    return idx >= start && idx < start + i.installments;
  };
  for (const p of parcelas) {
    for (const i of existing) if (same(i, p) && covers(i, M)) remove.add(i.id);
    const remaining = p.total - p.atual;
    if (remaining <= 0) continue;
    const alive = [...existing.filter((i) => !remove.has(i.id)), ...add];
    // Já existe uma compra parcelada cobrindo o último mês desta parcela: não duplica.
    if (alive.some((i) => same(i, p) && covers(i, M + remaining))) continue;
    add.push({
      id: crypto.randomUUID(),
      desc: p.desc,
      totalAmount: Math.round(p.amount * remaining * 100) / 100,
      installments: remaining,
      startMonth: ymFromIndex(M + 1),
      category: "Outros",
      inicio: ymFromIndex(M - (p.atual - 1)),
      parcelasTotal: p.total,
    });
  }
  return { remove, add };
}
