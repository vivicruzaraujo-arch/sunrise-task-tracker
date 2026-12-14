import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { useAllDays, summarize } from "@/lib/store";
import { DayPanel } from "@/components/DayPanel";
import { ChevronRight, Flame, Wallet, BookOpen, CheckCircle2 } from "lucide-react";

export const Route = createFileRoute("/historico")({
  head: () => ({
    meta: [
      { title: "Histórico — Rotina" },
      { name: "description", content: "Reveja seus dias anteriores." },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const days = useAllDays();
  const [selected, setSelected] = useState<string | null>(null);

  const keys = Object.keys(days).sort().reverse();

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto px-5 md:px-10 py-8 md:py-12">
        <header className="mb-8">
          <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--pink)] font-medium">
            Memória
          </p>
          <h1 className="font-serif text-3xl md:text-5xl mt-2">Histórico</h1>
        </header>

        {keys.length === 0 && (
          <div className="card-base p-8 text-center text-muted-foreground">
            Ainda não há registros. Comece um dia em <strong>Hoje</strong>.
          </div>
        )}

        <ul className="space-y-3">
          {keys.map((k) => {
            const sum = summarize(days[k]);
            const dt = new Date(k + "T00:00:00");
            return (
              <li key={k}>
                <button
                  onClick={() => setSelected(k)}
                  className="w-full card-base border-l-pink p-4 flex items-center gap-4 text-left hover:shadow-md transition"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-lg first-letter:uppercase">
                      {dt.toLocaleDateString("pt-BR", {
                        weekday: "long",
                        day: "2-digit",
                        month: "long",
                      })}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <CheckCircle2 size={12} className="text-[color:var(--pink)]" />
                        {sum.tasksDone}/{sum.tasksTotal} tarefas
                      </span>
                      <span className="flex items-center gap-1">
                        <Flame size={12} className="text-[color:var(--strawberry)]" />
                        {sum.kcal} kcal
                      </span>
                      <span className="flex items-center gap-1">
                        <Wallet size={12} className="text-[color:var(--teal-deep)]" />
                        R$ {sum.spent.toFixed(0)}
                      </span>
                      <span className="flex items-center gap-1">
                        <BookOpen size={12} className="text-[color:var(--teal)]" />
                        {sum.pages} págs
                      </span>
                    </div>
                  </div>
                  <ChevronRight size={18} className="text-muted-foreground" />
                </button>
              </li>
            );
          })}
        </ul>

        {selected && (
          <DayPanel dateKey={selected} onClose={() => setSelected(null)} />
        )}
      </div>
    </AppLayout>
  );
}
