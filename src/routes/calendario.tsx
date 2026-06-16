import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { Calendar } from "@/components/Calendar";

export const Route = createFileRoute("/calendario")({
  head: () => ({
    meta: [
      { title: "Calendário — Rotina" },
      {
        name: "description",
        content: "Visualize seu mês e abra cada dia em uma timeline hora a hora.",
      },
    ],
  }),
  component: CalendarPage,
});

function CalendarPage() {
  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto px-5 md:px-10 py-8 md:py-12">
        <header className="mb-8">
          <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--pink)] font-medium">
            Visão geral
          </p>
          <h1 className="font-serif text-3xl md:text-5xl mt-2">Calendário</h1>
          <p className="text-sm text-muted-foreground mt-2 max-w-xl">
            Clique em qualquer dia para abrir a agenda hora a hora.
          </p>
        </header>
        <Calendar />
      </div>
    </AppLayout>
  );
}
