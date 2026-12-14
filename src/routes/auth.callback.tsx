import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { setAuthSession } from "@/lib/auth";

export const Route = createFileRoute("/auth/callback")({
  ssr: false,
  component: AuthCallbackPage,
  head: () => ({
    meta: [
      { title: "Confirmando email — Rotina" },
      { name: "description", content: "Confirmação de email da sua conta Rotina." },
    ],
  }),
});

function AuthCallbackPage() {
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    async function finishConfirmation() {
      try {
        const url = new URL(window.location.href);
        const urlError =
          url.searchParams.get("error_description") || url.searchParams.get("error");

        if (urlError) {
          throw new Error(urlError.replace(/\+/g, " "));
        }

        const code = url.searchParams.get("code");
        if (!code) return;

        const { data, error } = await supabase.auth.exchangeCodeForSession(code);

        if (error) throw error;

        const session = data.session;
        if (!active) return;

        if (session && url.searchParams.get("next") === "nova-senha") {
          setAuthSession(session);
          navigate({ to: "/nova-senha", replace: true });
          return;
        }

        if (session) {
          setAuthSession(session);
          toast.success("Email confirmado. Bem-vinda!");
          navigate({ to: "/", replace: true });
          return;
        }

        toast.success("Email confirmado. Entre com seu email e senha.");
        navigate({ to: "/auth", replace: true });
      } catch (err) {
        if (!active) return;
        const message = err instanceof Error ? err.message : "Não foi possível confirmar o email.";
        toast.error(message);
        navigate({ to: "/auth", replace: true });
      }
    }

    finishConfirmation();

    return () => {
      active = false;
    };
  }, [navigate]);

  return (
    <div className="min-h-screen grid place-items-center bg-background px-4">
      <div className="text-center">
        <h1 className="font-serif text-3xl">
          <span className="text-[color:var(--pink)]">Rotina</span>
          <span className="text-[color:var(--teal-deep)]">.</span>
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">Confirmando seu email…</p>
      </div>
    </div>
  );
}