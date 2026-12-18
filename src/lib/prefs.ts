// Preferências deste aparelho (ficam no navegador, não no banco).
import { useSyncExternalStore } from "react";

const VOUCHER_KEY = "rotina.mostrarVoucher";
const listeners = new Set<() => void>();

export function getShowVoucher(): boolean {
  if (typeof localStorage === "undefined") return true;
  return localStorage.getItem(VOUCHER_KEY) !== "0";
}

export function setShowVoucher(show: boolean) {
  localStorage.setItem(VOUCHER_KEY, show ? "1" : "0");
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useShowVoucher(): boolean {
  return useSyncExternalStore(subscribe, getShowVoucher, () => true);
}
