import { useSyncExternalStore } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AuthState = {
  session: Session | null;
  user: User | null;
  loading: boolean;
};

let state: AuthState = { session: null, user: null, loading: true };
const listeners = new Set<() => void>();
let initialized = false;

function emit() {
  listeners.forEach((l) => l());
}

function ensureInit() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  supabase.auth.getSession().then(({ data }) => {
    state = {
      session: data.session,
      user: data.session?.user ?? null,
      loading: false,
    };
    emit();
  });

  supabase.auth.onAuthStateChange((_event, session) => {
    state = { session, user: session?.user ?? null, loading: false };
    emit();
  });
}

export function useAuth(): AuthState {
  return useSyncExternalStore(
    (l) => {
      ensureInit();
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => {
      ensureInit();
      return state;
    },
    () => ({ session: null, user: null, loading: true }),
  );
}

export async function signOut() {
  await supabase.auth.signOut();
}
