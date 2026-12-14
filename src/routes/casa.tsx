import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { HeartHandshake, Plus, Trash2, ArrowLeftRight } from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import { todayKey } from "@/lib/store";
import {
  balanceOf,
  getHousePrefs,
  myShare,
  saveHousePrefs,
  useHouseActions,
  useHouseEntries,
  type Payer,
} from "@/lib/house";

export const Route = createFileRoute("/casa")({
  head: () => ({ meta: [{ title: "Casa — Rotina" }] }),
  component: CasaPage,
});

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function CasaPage() {
  const { data: entries = [], isLoading, error } = useHouseEntries();
  const { addExpense, addSettlement, remove } = useHouseActions();

  const [prefs, setPrefs] = useState({ partner: "Meu noivo", pct: 50 });
  useEffect(() => setPrefs(getHousePrefs()), []);
  const partner = prefs.partner || "Meu noivo";

  const [desc, setDesc] = useState("");
  const [valor, setValor] = useState("");
  const [pct, setPct] = useState<number | null>(null);
  const [payer, setPayer] = useState<Payer>("eu");
  const [date, setDate] = useState(todayKey());
  const effectivePct = pct ?? prefs.pct;

  const balance = balanceOf(entries);
  const month = todayKey().slice(0, 7);
  const monthEntries = useMemo(() => entries.filter((e) => e.data.startsWith(month) && e.tipo === "despesa"), [entries, month]);
  const monthTotal = monthEntries.reduce((s, e) => s + e.valor_total, 0);
  const monthMine = monthEntries.reduce((s, e) => s + myShare(e), 0);

  async function submit() {
    const v = Number(valor.replace(",", "."));
    if (!desc.trim() || !v) return;
    await addExpense({ descricao: desc.trim(), valor_total: v, minha_parte_pct: effectivePct, pago_por: payer, data: date });
    setDesc("");
    setValor("");
    setPct(null);
  }

  function settle() {
    if (!balance) return;
    addSettlement({ valor: Math.abs(balance), pago_por: balance > 0 ? "parceiro" : "eu", data: todayKey() });
  }

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto px-5 md:px-10 py-8 md:py-12">
        <header className="mb-8">
          <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--strawberry)] font-medium">Dividido a dois</p>
          <h1 className="mt-2 leading-tight">
            <span className="font-display text-4xl md:text-5xl text-[color:var(--matcha-deep)]">NOSSA </span>
            <span className="font-script text-5xl md:text-6xl text-[color:var(--strawberry)]">casa</span>
          </h1>
        </header>

        {error && (
          <div className="card-base p-5 mb-6 text-sm">
            A tabela da casa ainda não foi criada no banco de dados. No Lovable, peça: <i>“aplique a migration
            despesas_casa que está na pasta supabase/migrations”</i>.
          </div>
        )}

        <div className="grid md:grid-cols-3 gap-4 mb-6">
          <div className="card-base p-5 md:col-span-2 border-l-pink">
            <p className="text-xs uppercase tracking-wider text-[color:var(--strawberry)] font-medium flex items-center gap-1.5">
              <HeartHandshake size={14} /> Saldo entre vocês
            </p>
            <p className="font-serif text-3xl mt-2">
              {balance === 0 ? "Tudo certo ✿" : balance > 0 ? `${partner} te deve ${brl(balance)}` : `Você deve ${brl(-balance)} a ${partner}`}
            </p>
            {balance !== 0 && (
              <button
                onClick={settle}
                className="mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm border border-[color:var(--matcha)] text-[color:var(--matcha-deep)] hover:bg-[color:var(--matcha-pale)]"
              >
                <ArrowLeftRight size={14} /> Registrar acerto ({brl(Math.abs(balance))})
              </button>
            )}
          </div>
          <div className="card-base p-5 border-l-teal">
            <p className="text-xs uppercase tracking-wider text-[color:var(--matcha-deep)] font-medium">Este mês</p>
            <p className="font-serif text-2xl mt-2">{brl(monthTotal)}</p>
            <p className="text-xs text-muted-foreground mt-1">sua parte: {brl(monthMine)}</p>
          </div>
        </div>

        <div className="card-base p-5 md:p-6 mb-6">
          <h2 className="font-serif text-xl mb-4">Nova despesa da casa</h2>
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_140px_150px]">
            <input
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Ex.: Mercado do mês, conta de luz, aluguel"
              className="rounded-full border border-border bg-card px-4 py-2.5 text-sm"
            />
            <input
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              inputMode="decimal"
              placeholder="Valor total"
              className="rounded-full border border-border bg-card px-4 py-2.5 text-sm"
            />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-full border border-border bg-card px-4 py-2.5 text-sm"
            />
          </div>

          <div className="mt-4 grid md:grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-muted-foreground mb-2">Quem pagou?</p>
              <div className="flex gap-2">
                {(["eu", "parceiro"] as Payer[]).map((p) => (
                  <button
                    key={p}
                    onClick={() => setPayer(p)}
                    className={`flex-1 rounded-full py-2 text-sm border ${
                      payer === p
                        ? "bg-[color:var(--strawberry)] text-white border-transparent"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    {p === "eu" ? "Eu" : partner}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-2">
                Minha parte: <b className="text-foreground">{effectivePct}%</b>
                {Number(valor.replace(",", ".")) > 0 && (
                  <> · {brl((Number(valor.replace(",", ".")) * effectivePct) / 100)}</>
                )}
              </p>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={effectivePct}
                onChange={(e) => setPct(Number(e.target.value))}
                className="w-full accent-[color:var(--strawberry)]"
              />
            </div>
          </div>

          <button
            onClick={submit}
            disabled={!desc.trim() || !valor}
            className="mt-5 w-full md:w-auto inline-flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-medium text-white bg-[color:var(--matcha-deep)] disabled:opacity-40"
          >
            <Plus size={16} /> Adicionar
          </button>
          <p className="text-xs text-muted-foreground mt-3">
            Sua parte entra automaticamente nos seus gastos pessoais (categoria Casa).
          </p>
        </div>

        <div className="card-base p-5 md:p-6 mb-6">
          <h2 className="font-serif text-xl mb-3">Histórico</h2>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          ) : entries.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma despesa ainda.</p>
          ) : (
            <ul className="divide-y divide-border">
              {entries.map((e) => (
                <li key={e.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm truncate">{e.descricao}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(e.data + "T12:00:00").toLocaleDateString("pt-BR")} ·{" "}
                      {e.tipo === "acerto"
                        ? e.pago_por === "eu"
                          ? `você pagou ${partner}`
                          : `${partner} te pagou`
                        : `pago por ${e.pago_por === "eu" ? "você" : partner} · sua parte ${brl(myShare(e))} (${e.minha_parte_pct}%)`}
                    </p>
                  </div>
                  <p className="font-serif text-lg whitespace-nowrap">{brl(e.valor_total)}</p>
                  <button
                    onClick={() => remove(e)}
                    className="h-8 w-8 grid place-items-center rounded-full text-muted-foreground hover:bg-muted"
                    aria-label="Remover"
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card-base p-5 md:p-6 bg-[color:var(--matcha-pale)]">
          <h2 className="font-serif text-lg mb-3">Preferências</h2>
          <div className="grid md:grid-cols-2 gap-3">
            <label className="text-xs text-muted-foreground">
              Nome dele
              <input
                value={prefs.partner}
                onChange={(e) => {
                  const p = { ...prefs, partner: e.target.value };
                  setPrefs(p);
                  saveHousePrefs(p);
                }}
                className="mt-1 w-full rounded-full border border-border bg-card px-4 py-2 text-sm text-foreground"
              />
            </label>
            <label className="text-xs text-muted-foreground">
              Divisão padrão (minha parte, %)
              <input
                type="number"
                min={0}
                max={100}
                value={prefs.pct}
                onChange={(e) => {
                  const p = { ...prefs, pct: Math.min(100, Math.max(0, Number(e.target.value) || 0)) };
                  setPrefs(p);
                  saveHousePrefs(p);
                }}
                className="mt-1 w-full rounded-full border border-border bg-card px-4 py-2 text-sm text-foreground"
              />
            </label>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
