import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/nova-senha")({
  ssr: false,
  component: NewPasswordPage,
  head: () => ({ meta: [{ title: "Nova senha — Rotina" }] }),
});

function NewPasswordPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      toast.error("As duas senhas não são iguais.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(
        error.message.includes("weak") ? "Essa senha é muito fraca. Tente uma mais forte." : error.message,
      );
      return;
    }
    toast.success("Senha nova salva! ✿");
    navigate({ to: "/", replace: true });
  }

  return (
    <div className="min-h-screen grid place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="font-script text-5xl text-[color:var(--strawberry)] leading-none">Rotina</h1>
          <p className="font-display text-2xl text-[color:var(--matcha)] tracking-[0.12em]">PLANNER</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
          {loading ? (
            <p className="text-sm text-muted-foreground text-center">Carregando…</p>
          ) : !user ? (
            <div className="text-sm text-muted-foreground text-center space-y-3">
              <p>O link expirou ou já foi usado. Peça um novo na tela de entrar, em “Esqueci minha senha”.</p>
              <button onClick={() => navigate({ to: "/auth" })} className="text-[color:var(--strawberry)] underline">
                Ir para entrar
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <h2 className="font-serif text-xl">Crie sua senha nova</h2>
              <Input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                placeholder="Senha nova (mín. 8 caracteres)"
              />
              <Input
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
                minLength={8}
                placeholder="Repita a senha"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[color:var(--pink)] text-white py-2.5 text-sm font-medium hover:opacity-90 transition disabled:opacity-50"
              >
                {busy ? "Salvando…" : "Salvar senha"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
