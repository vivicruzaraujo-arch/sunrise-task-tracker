import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { PomodoroSection } from "@/components/sections/PomodoroSection";

export const Route = createFileRoute("/pomodoro")({
  head: () => ({
    meta: [
      { title: "Pomodoro — Rotina" },
      { name: "description", content: "Timer Pomodoro para sessões de foco." },
    ],
  }),
  component: PomodoroPage,
});

function PomodoroPage() {
  return (
    <AppLayout>
      <div className="max-w-xl mx-auto px-5 md:px-10 py-8 md:py-12">
        <header className="mb-8">
          <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--pink)] font-medium">
            Foco
          </p>
          <h1 className="font-serif text-3xl md:text-5xl mt-2">Pomodoro</h1>
        </header>
        <PomodoroSection />
      </div>
    </AppLayout>
  );
}
