import { useState } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, Tooltip, CartesianGrid } from "recharts";
import { ChevronDown, ChevronUp } from "lucide-react";
import { ymLabel, type MonthRow } from "@/lib/month-summary";

const brl = (n: number) => `R$ ${n.toFixed(2).replace(".", ",")}`;
const SHORT = (ym: string) => ymLabel(ym).split(" de ")[0].slice(0, 3).replace(/^./, (c) => c.toUpperCase());

export function MonthsSummary({
  rows,
  selectedYm,
  onSelect,
  showVoucher = true,
}: {
  rows: MonthRow[];
  selectedYm: string;
  onSelect: (ym: string) => void;
  showVoucher?: boolean;
}) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? rows : rows.slice(0, 12);
  const withData = rows.filter((r) => r.entradas > 0 || r.gastos > 0);
  const avgGasto = withData.length ? withData.reduce((s, r) => s + r.gastos, 0) / withData.length : 0;
  const avgEntrada = withData.length ? withData.reduce((s, r) => s + r.entradas, 0) / withData.length : 0;
  const totalSaldo = withData.reduce((s, r) => s + r.saldo, 0);
  const chartData = [...rows]
    .slice(0, 12)
    .reverse()
    .map((r) => ({ mes: SHORT(r.ym), Entradas: Math.round(r.entradas), Gastos: Math.round(r.gastos) }));

  return (
    <section className="card-base border-l-pink-soft p-5 md:p-6 mb-6">
      <p className="text-xs uppercase tracking-wider text-[color:var(--pink)] font-medium">Resumo entre meses</p>
      <h2 className="font-serif text-xl md:text-2xl mt-1">Quanto entrou e saiu em cada mês</h2>

      {withData.length === 0 ? (
        <p className="text-sm text-muted-foreground mt-3">
          Ainda não há meses com lançamentos. Assim que você lançar gastos ou importar um extrato, eles aparecem aqui.
        </p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-[color:var(--matcha-pale)] px-4 py-3">
              <p className="text-xs text-[color:var(--matcha-deep)] uppercase tracking-wider">Gasto médio por mês</p>
              <p className="font-serif text-2xl mt-1">{brl(avgGasto)}</p>
            </div>
            <div className="rounded-xl bg-[color:var(--matcha-pale)] px-4 py-3">
              <p className="text-xs text-[color:var(--matcha-deep)] uppercase tracking-wider">Entrada média por mês</p>
              <p className="font-serif text-2xl mt-1">{brl(avgEntrada)}</p>
            </div>
            <div className="rounded-xl bg-[color:var(--strawberry-pale)] px-4 py-3">
              <p className="text-xs text-[color:var(--strawberry)] uppercase tracking-wider">Saldo somado</p>
              <p
                className="font-serif text-2xl mt-1"
                style={{ color: totalSaldo >= 0 ? "var(--matcha-deep)" : "var(--strawberry)" }}
              >
                {totalSaldo >= 0 ? "" : "-"}
                {brl(Math.abs(totalSaldo))}
              </p>
            </div>
          </div>

          <div className="mt-5 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E0D0" vertical={false} />
                <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v) => brl(Number(v))} />
                <Bar dataKey="Entradas" fill="#8FA163" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Gastos" fill="#B85C72" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <ul className="mt-4 divide-y divide-[color:var(--matcha-soft)]/40">
            {visible.map((r) => {
              const pct = r.entradas > 0 ? Math.min(100, (r.gastos / r.entradas) * 100) : 100;
              const active = r.ym === selectedYm;
              return (
                <li key={r.ym}>
                  <button
                    type="button"
                    onClick={() => onSelect(r.ym)}
                    className={`w-full text-left py-3 px-2 rounded-lg transition-colors ${
                      active ? "bg-[color:var(--pink-bg)]/60" : "hover:bg-[color:var(--matcha-pale)]/50"
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="font-medium first-letter:uppercase">{ymLabel(r.ym)}</span>
                      <span
                        className="font-serif text-lg"
                        style={{ color: r.saldo >= 0 ? "var(--matcha-deep)" : "var(--strawberry)" }}
                      >
                        {r.saldo >= 0 ? "sobrou" : "faltou"} {brl(Math.abs(r.saldo))}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-muted-foreground">
                      <span>entrou {brl(r.entradas)}</span>
                      <span>gastou {brl(r.gastos)}</span>
                      <span>
                        dia a dia {brl(r.gastosDia)} · fixos {brl(r.fixos)} · parcelas {brl(r.parcelas)}
                      </span>
                      {showVoucher && (r.cajuRecebido > 0 || r.cajuGasto > 0) && (
                        <span>
                          Caju: recebeu {brl(r.cajuRecebido)}, usou {brl(r.cajuGasto)}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-[color:var(--matcha-pale)] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          background: pct > 100 || r.saldo < 0 ? "var(--strawberry)" : "var(--matcha)",
                        }}
                      />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {rows.length > 12 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="mt-3 inline-flex items-center gap-1 text-sm text-[color:var(--matcha-deep)] underline"
            >
              {showAll ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              {showAll ? "Mostrar só os últimos 12 meses" : `Ver todos os ${rows.length} meses`}
            </button>
          )}

          <p className="mt-4 text-xs text-muted-foreground">
            Fixos e parcelas de hoje aparecem em todos os meses desde o primeiro lançamento. A renda digitada em
            “Mês atual” vale só para o mês atual: para meses passados, a entrada vem dos ganhos lançados ou do extrato.
          </p>
        </>
      )}
    </section>
  );
}
