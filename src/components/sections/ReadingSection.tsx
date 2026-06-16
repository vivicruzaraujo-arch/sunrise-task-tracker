import { BookOpen, Minus, Plus, GraduationCap } from "lucide-react";
import { actions, useSettings, type DayData } from "@/lib/store";
import { SectionCard, Progress } from "../SectionCard";

export function ReadingSection({
  dateKey,
  data,
}: {
  dateKey: string;
  data: DayData;
}) {
  const settings = useSettings();
  const pages = data.reading.pages;
  const pct = (pages / settings.pagesGoal) * 100;
  const book = settings.currentBook;
  const bookPct = book.total ? (book.page / book.total) * 100 : 0;

  return (
    <SectionCard
      title="Leitura & estudos"
      accent="teal"
      icon={<BookOpen size={18} className="text-[color:var(--teal)]" />}
      right={
        <span className="text-xs whitespace-nowrap">
          <span className="font-medium text-[color:var(--teal-deep)]">{pages}</span>
          <span className="text-muted-foreground"> / {settings.pagesGoal} págs</span>
        </span>
      }
    >
      <Progress value={pct} color="teal" />

      <div className="mt-5 flex items-center gap-3">
        <button
          onClick={() => actions.setPages(dateKey, pages - 1)}
          className="h-10 w-10 rounded-full border border-border grid place-items-center hover:bg-muted transition"
          aria-label="Menos"
        >
          <Minus size={16} />
        </button>
        <div className="flex-1 text-center">
          <p className="font-serif text-3xl">{pages}</p>
          <p className="text-xs text-muted-foreground uppercase tracking-wide">
            páginas hoje
          </p>
        </div>
        <button
          onClick={() => actions.setPages(dateKey, pages + 1)}
          className="h-10 w-10 rounded-full bg-[color:var(--teal)] text-white grid place-items-center hover:opacity-90 transition"
          aria-label="Mais"
        >
          <Plus size={16} />
        </button>
      </div>

      <div className="mt-5 grid sm:grid-cols-2 gap-3">
        <div className="rounded-lg bg-[color:var(--teal-soft)]/60 p-3">
          <p className="text-[11px] uppercase tracking-wide text-[color:var(--teal-deep)]/80">
            Leitura
          </p>
          <p className="font-serif text-lg text-[color:var(--teal-deep)]">
            {settings.readingTime}
          </p>
        </div>
        <div className="rounded-lg bg-[color:var(--pink-bg)] p-3 flex items-center gap-3">
          <GraduationCap size={18} className="text-[color:var(--pink)]" />
          <div>
            <p className="text-[11px] uppercase tracking-wide text-[color:var(--teal-deep)]/80">
              Estudos
            </p>
            <p className="font-serif text-lg">{settings.studyTime}</p>
          </div>
        </div>
      </div>

      <div className="mt-5 rounded-lg border border-border p-4">
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
          Livro atual
        </p>
        <p className="font-serif text-lg mt-0.5">{book.title}</p>
        <p className="text-xs text-muted-foreground mt-1">
          Página {book.page} de {book.total}
        </p>
        <div className="mt-2">
          <Progress value={bookPct} color="teal-deep" />
        </div>
      </div>
    </SectionCard>
  );
}
