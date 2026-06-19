import { Link, useRouterState } from "@tanstack/react-router";
import {
  CalendarDays,
  CalendarRange,
  Home,
  History,
  Settings as SettingsIcon,
  Timer,
  Wallet,
} from "lucide-react";
import type { ReactNode } from "react";

const nav = [
  { to: "/", label: "Hoje", icon: Home },
  { to: "/semana", label: "Semana", icon: CalendarRange },
  { to: "/calendario", label: "Calendário", icon: CalendarDays },
  { to: "/financas", label: "Finanças", icon: Wallet },
  { to: "/pomodoro", label: "Pomodoro", icon: Timer },
  { to: "/historico", label: "Histórico", icon: History },
  { to: "/configuracoes", label: "Configurações", icon: SettingsIcon },
] as const;

export function AppLayout({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="min-h-screen w-full bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 w-60 flex-col border-r border-border bg-card px-5 py-7 z-20">
        <Link to="/" className="block mb-10">
          <h1 className="font-serif text-2xl leading-none">
            <span className="text-[color:var(--pink)]">Rotina</span>
            <span className="text-[color:var(--teal-deep)]">.</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1 tracking-wide uppercase">
            Daily planner
          </p>
        </Link>

        <nav className="flex flex-col gap-1">
          {nav.map((item) => {
            const active =
              item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                  active
                    ? "bg-[color:var(--pink-bg)] text-foreground font-medium"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon
                  size={18}
                  className={active ? "text-[color:var(--pink)]" : ""}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto rounded-lg bg-[color:var(--teal-soft)] p-4">
          <p className="font-serif text-base text-[color:var(--teal-deep)]">
            Pequenos passos.
          </p>
          <p className="text-xs text-[color:var(--teal-deep)]/80 mt-1">
            Constância vence intensidade.
          </p>
        </div>
      </aside>

      <main className="md:pl-60 pb-24 md:pb-0 min-h-screen">{children}</main>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-card border-t border-border overflow-x-auto">
        <ul className="flex min-w-max">
          {nav.map((item) => {
            const active =
              item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
            const Icon = item.icon;
            return (
              <li key={item.to} className="flex-1 min-w-[68px]">
                <Link
                  to={item.to}
                  className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 text-[11px] ${
                    active
                      ? "text-[color:var(--pink)] font-medium"
                      : "text-muted-foreground"
                  }`}
                >
                  <Icon size={20} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
