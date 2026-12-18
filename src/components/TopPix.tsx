import { useState } from "react";
import type { PixRecipient } from "@/lib/pix";

const brl = (n: number) => `R$ ${n.toFixed(2).replace(".", ",")}`;

export function TopPix({
  month,
  all,
}: {
  month: PixRecipient[];
  all: PixRecipient[];
}) {
  const [scope, setScope] = useState<"month" | "all">("month");
  const items = scope === "month" ? month : all;
  const max = items[0]?.total ?? 0;

  return (
    <section className="card-base border-l-teal p-5 md:p-6 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-[color:var(--matcha-deep)] font-medium">Pix enviados</p>
          <h2 className="font-serif text-xl md:text-2xl mt-1">Top 5 pessoas</h2>
        </div>
        <div className="inline-flex rounded-full bg-[color:var(--matcha-pale)] p-1 text-xs">
          {(
            [
              ["month", "Meses escolhidos"],
              ["all", "Todo o período"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setScope(value)}
              className={`rounded-full px-3 py-1 transition-colors ${
                scope === value ? "bg-white shadow-sm text-foreground" : "text-muted-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground mt-4">
          Nenhum Pix enviado {scope === "month" ? "nos meses escolhidos" : "até agora"}. Lance com a forma “Pix” ou importe o extrato.
        </p>
      ) : (
        <ol className="mt-4 space-y-3">
          {items.map((p, i) => (
            <li key={p.name + i}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate">
                  <span className="text-muted-foreground mr-2">{i + 1}.</span>
                  <span className="font-medium">{p.name}</span>
                </span>
                <span className="font-serif text-lg whitespace-nowrap">{brl(p.total)}</span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 flex-1 rounded-full bg-[color:var(--matcha-pale)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[color:var(--matcha)]"
                    style={{ width: `${max > 0 ? (p.total / max) * 100 : 0}%` }}
                  />
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {p.count} Pix
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
