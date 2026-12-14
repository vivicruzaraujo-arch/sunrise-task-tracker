import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  CalendarDays,
  CalendarRange,
  Home,
  History,
  Settings as SettingsIcon,
  Timer,
  Wallet,
  LogOut,
  HeartHandshake,
} from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { useAuth, signOut } from "@/lib/auth";
import { migrateLegacyIfNeeded } from "@/lib/legacy-migration";
import { toast } from "sonner";
import { QuickCapture } from "@/components/QuickCapture";

const nav = [
  { to: "/", label: "Hoje", icon: Home },
  { to: "/semana", label: "Semana", icon: CalendarRange },
  { to: "/calendario", label: "Calendário", icon: CalendarDays },
  { to: "/financas", label: "Finanças", icon: Wallet },
  { to: "/casa", label: "Casa", icon: HeartHandshake },
  { to: "/pomodoro", label: "Pomodoro", icon: Timer },
  { to: "/historico", label: "Histórico", icon: History },
  { to: "/configuracoes", label: "Configurações", icon: SettingsIcon },
] as const;

export function AppLayout({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const navIndex = (p: string) => nav.findIndex((n) => (n.to === "/" ? p === "/" : p.startsWith(n.to)));
  const lastPath = useRef(pathname);
  const routeTurn = useRef<"next" | "prev" | null>(null);
  if (lastPath.current !== pathname) {
    routeTurn.current = navIndex(pathname) >= navIndex(lastPath.current) ? "next" : "prev";
    lastPath.current = pathname;
  }

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/auth" });
    }
  }, [loading, user, navigate]);

  useEffect(() => {
    if (user) migrateLegacyIfNeeded(user.id);
  }, [user]);

  async function handleLogout() {
    await signOut();
    toast.success("Você saiu da conta");
    navigate({ to: "/auth" });
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen grid place-items-center bg-background">
        <div className="text-sm text-muted-foreground">Carregando…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-background text-foreground">
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-60 flex-col border-r border-border bg-card px-5 py-7 z-20">
        <Link to="/" className="block mb-10">
          <h1 className="leading-none">
            <span className="font-script text-5xl text-[color:var(--strawberry)]">Rotina</span>
          </h1>
          <p className="font-display text-2xl text-[color:var(--matcha)] -mt-1 tracking-[0.12em]">
            PLANNER
          </p>
          <p className="font-serif italic text-sm text-[color:var(--strawberry)] mt-2">
            make everyday worth it!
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
                className={`flex items-center gap-3 rounded-xl px-3 py-3 text-base transition-colors ${
                  active
                    ? "bg-[color:var(--pink-bg)] text-foreground font-medium"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon size={20} className={active ? "text-[color:var(--pink)]" : ""} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto space-y-3">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <LogOut size={18} />
            Sair
          </button>
          <div className="rounded-2xl bg-[color:var(--matcha-pale)] p-4">
            <p className="font-serif italic text-base text-[color:var(--teal-deep)]">
              Pequenos passos.
            </p>
            <p className="text-xs text-[color:var(--teal-deep)]/80 mt-1">
              Constância vence intensidade.
            </p>
          </div>
        </div>
      </aside>

      <main className="lg:pl-60 pb-28 lg:pb-0 min-h-screen book overflow-x-hidden">
        <div key={pathname} className={`book-page route-turn ${routeTurn.current ? `turn-${routeTurn.current}` : ""}`}>
          {children}
        </div>
      </main>

      <QuickCapture />

      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-card/95 backdrop-blur border-t border-border overflow-x-auto pb-[env(safe-area-inset-bottom)]">
        <ul className="flex min-w-max sm:min-w-0 sm:w-full">
          {nav.map((item) => {
            const active =
              item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
            const Icon = item.icon;
            return (
              <li key={item.to} className="flex-1 min-w-[68px]">
                <Link
                  to={item.to}
                  className={`flex flex-col items-center justify-center gap-1 py-3 px-2 text-xs sm:text-sm ${
                    active
                      ? "text-[color:var(--pink)] font-medium"
                      : "text-muted-foreground"
                  }`}
                >
                  <Icon size={22} />
                  {item.label}
                </Link>
              </li>
            );
          })}
          <li className="flex-1 min-w-[68px]">
            <button
              onClick={handleLogout}
              className="w-full flex flex-col items-center justify-center gap-1 py-3 px-2 text-xs sm:text-sm text-muted-foreground"
            >
              <LogOut size={22} />
              Sair
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}
