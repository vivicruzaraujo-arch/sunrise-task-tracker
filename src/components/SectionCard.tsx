import type { ReactNode } from "react";

export function SectionCard({
  title,
  icon,
  accent = "pink",
  right,
  children,
}: {
  title: string;
  icon?: ReactNode;
  accent?: "pink" | "pink-soft" | "teal" | "teal-deep";
  right?: ReactNode;
  children: ReactNode;
}) {
  const borderClass = {
    pink: "border-l-pink",
    "pink-soft": "border-l-pink-soft",
    teal: "border-l-teal",
    "teal-deep": "border-l-teal-deep",
  }[accent];

  return (
    <section
      className={`card-base ${borderClass} p-5 md:p-6 min-w-0`}
    >
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-4">
        <div className="flex items-center gap-2 min-w-0">
          {icon}
          <h2 className="font-serif text-xl md:text-2xl leading-tight">{title}</h2>
        </div>
        <div className="ml-auto">{right}</div>
      </header>
      {children}
    </section>
  );
}

export function Progress({
  value,
  color = "pink",
}: {
  value: number;
  color?: "pink" | "pink-soft" | "teal" | "teal-deep";
}) {
  const bg = {
    pink: "var(--pink)",
    "pink-soft": "var(--pink-soft)",
    teal: "var(--teal)",
    "teal-deep": "var(--teal-deep)",
  }[color];
  return (
    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: bg }}
      />
    </div>
  );
}
