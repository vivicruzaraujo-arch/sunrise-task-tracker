import { createFileRoute, Outlet, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { setAuthSession, useAuth } from "@/lib/auth";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/auth")({
  ssr: false,
  component: AuthPage,
  head: () => ({
    meta: [
      { title: "Entrar — Rotina" },
      { name: "description", content: "Faça login ou crie sua conta para acessar o Rotina." },
    ],
  }),
});

function AuthPage() {
  const isCallbackRoute = useRouterState({
    select: (s) => s.matches.some((match) => match.fullPath === "/auth/callback"),
  });
  const isCallbackPath = typeof window !== "undefined" && window.location.pathname === "/auth/callback";
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [resetSent, setResetSent] = useState(false);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [signedUp, setSignedUp] = useState(false);

  useEffect(() => {
    if (!isCallbackRoute && !isCallbackPath && !loading && user) {
      navigate({ to: "/" });
    }
  }, [isCallbackRoute, isCallbackPath, user, loading, navigate]);

  if (isCallbackRoute || isCallbackPath) {
    return <Outlet />;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/callback?next=nova-senha`,
        });
        if (error) throw error;
        setResetSent(true);
        return;
      }
      if (mode === "login") {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        setAuthSession(data.session);
        toast.success("Bem-vinda de volta!");
        router.invalidate();
        navigate({ to: "/", replace: true });
      } else {
        const redirectTo =
          typeof window !== "undefined" ? `${window.location.origin}/auth/callback` : undefined;
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { nome },
            emailRedirectTo: redirectTo,
          },
        });
        if (error) throw error;
        setSignedUp(true);
        toast.success("Enviamos um link de confirmação para seu email.");
      }
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : "Algo deu errado";
      const msg = rawMsg.includes("Invalid login credentials")
        ? "Email ou senha incorretos, ou o email ainda não foi confirmado. Se acabou de criar a conta, confirme pelo link enviado."
        : rawMsg.includes("User already registered") || rawMsg.includes("already registered")
          ? "Esse email já tem uma conta. Confirme o email pelo link enviado ou entre com sua senha."
        : rawMsg.includes("Password is known to be weak")
          ? "Essa senha é muito fraca. Use uma senha mais forte para criar sua conta."
          : rawMsg;
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen grid place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="font-script text-5xl text-[color:var(--strawberry)] leading-none">Rotina</h1>
          <p className="font-display text-2xl text-[color:var(--matcha)] tracking-[0.12em]">PLANNER</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex gap-1 rounded-lg bg-muted p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setSignedUp(false);
              }}
              className={`flex-1 rounded-md py-2 text-sm transition ${
                mode === "login"
                  ? "bg-card shadow text-foreground font-medium"
                  : "text-muted-foreground"
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setSignedUp(false);
              }}
              className={`flex-1 rounded-md py-2 text-sm transition ${
                mode === "signup"
                  ? "bg-card shadow text-foreground font-medium"
                  : "text-muted-foreground"
              }`}
            >
              Cadastrar
            </button>
          </div>

          {mode === "forgot" ? (
            resetSent ? (
              <div className="text-sm text-muted-foreground text-center py-4 space-y-3">
                <p>
                  Se existir uma conta com <strong>{email}</strong>, enviamos um link para criar uma senha nova.
                </p>
                <p>Abra o email (olhe também o spam) e toque no link neste mesmo aparelho.</p>
                <button type="button" onClick={() => { setMode("login"); setResetSent(false); }} className="text-[color:var(--strawberry)] underline">
                  Voltar para entrar
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Digite o email da sua conta. Vamos mandar um link para você criar uma senha nova.
                </p>
                <Input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="voce@exemplo.com"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-[color:var(--pink)] text-white py-2.5 text-sm font-medium hover:opacity-90 transition disabled:opacity-50"
                >
                  {busy ? "Enviando…" : "Enviar link"}
                </button>
                <button type="button" onClick={() => setMode("login")} className="w-full text-xs text-muted-foreground underline">
                  Lembrei a senha
                </button>
              </form>
            )
          ) : signedUp ? (
            <div className="text-sm text-muted-foreground text-center py-6">
              <p className="mb-3">
                Enviamos um link de confirmação para <strong>{email}</strong>.
              </p>
              <p>Clique no link para ativar sua conta e depois volte aqui para entrar.</p>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              {mode === "signup" && (
                <div>
                  <label className="block text-xs font-medium mb-1.5">Nome</label>
                  <Input
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    required
                    placeholder="Seu nome"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium mb-1.5">Email</label>
                <Input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="voce@exemplo.com"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">Senha</label>
                <Input
                  type="password"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={mode === "signup" ? 8 : 6}
                  placeholder="••••••••"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[color:var(--pink)] text-white py-2.5 text-sm font-medium hover:opacity-90 transition disabled:opacity-50"
              >
                {busy ? "Aguarde…" : mode === "login" ? "Entrar" : "Criar conta"}
              </button>
              {mode === "login" && (
                <button
                  type="button"
                  onClick={() => setMode("forgot")}
                  className="w-full text-xs text-[color:var(--strawberry)] underline"
                >
                  Esqueci minha senha
                </button>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
