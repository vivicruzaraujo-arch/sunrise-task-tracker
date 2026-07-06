import { useSyncExternalStore } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AuthState = {
  session: Session | null;
  user: User | null;
  loading: boolean;
};

let state: AuthState = { session: null, user: null, loading: true };
const serverSnapshot: AuthState = { session: null, user: null, loading: true };
const listeners = new Set<() => void>();
let initialized = false;
let stateVersion = 0;

function emit() {
  listeners.forEach((l) => l());
}

export function setAuthSession(session: Session | null) {
  stateVersion += 1;
  state = {
    session,
    user: session?.user ?? null,
    loading: false,
  };
  emit();
}

function ensureInit() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  const initVersion = stateVersion;

  supabase.auth.getSession().then(({ data }) => {
    if (initVersion !== stateVersion && !data.session) return;
    setAuthSession(data.session);
  });

  supabase.auth.onAuthStateChange((_event, session) => {
    setAuthSession(session);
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
    () => serverSnapshot,
  );
}

export async function signOut() {
  await supabase.auth.signOut();
}
