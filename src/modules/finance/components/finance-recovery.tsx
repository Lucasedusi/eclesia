"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { announceFinanceChange } from "../hooks/use-finance-resume";
import { Button } from "@/components/ui/button";
import { checkFinanceOperation } from "../actions/finance-recovery.actions";
import type { FinanceActionResult } from "../types/finance.types";

const Scope = createContext("");
const lifetime = 24 * 60 * 60 * 1000;
const changed = "finance-recovery-change";

function outstanding(prefix: string) {
  const keys = Object.keys(localStorage).filter(key => key.startsWith(prefix));
  return keys.filter(key => {
    const deadline = Number(localStorage.getItem(key));
    if (deadline > Date.now() && deadline <= Date.now() + lifetime) return true;
    localStorage.removeItem(key);
    return false;
  });
}

function forget(key: string) {
  try {
    localStorage.removeItem(key);
    window.dispatchEvent(new Event(changed));
  } catch {
    // A storage failure cannot turn a confirmed server response into a failure.
  }
}

export function FinanceRecovery({ scope, children }: { scope: string; children: ReactNode }) {
  const prefix = `finance:pending:${scope}:`;
  const [notice, setNotice] = useState<{ key: string; confirmed: boolean } | null>(null);
  useEffect(() => {
    let generation = 0;
    async function review() {
      const current = ++generation;
      let key: string | undefined;
      try { key = outstanding(prefix)[0]; } catch { return; }
      if (!key) return setNotice(null);
      setNotice({ key, confirmed: false });
      const confirmed = await checkFinanceOperation(key.slice(prefix.length)).catch(() => false);
      if (confirmed && current === generation) setNotice({ key, confirmed });
    }
    void review();
    window.addEventListener("pageshow", review);
    window.addEventListener(changed, review);
    return () => {
      generation++;
      window.removeEventListener("pageshow", review);
      window.removeEventListener(changed, review);
    };
  }, [prefix]);
  return (
    <Scope.Provider value={prefix}>
      {notice && notice.key.startsWith(prefix) && (
        <div className="notice" role="alert">
          {notice.confirmed
            ? "O servidor confirmou a operação anterior. Confira o histórico antes de fazer outro lançamento."
            : "Há uma operação sem resposta neste navegador. Confira o histórico da unidade, as importações ou as contas a pagar antes de repetir."}
          <Button variant="secondary" onClick={() => forget(notice.key)}>Já conferi o histórico</Button>
        </div>
      )}
      {children}
    </Scope.Provider>
  );
}

// Persist only an opaque UUID and expiry, never form contents or financial data.
// A retry from the open form uses the same UUID and is safe to send again.
export function useTrackedFinanceAction<T, R>(action: (input: T) => Promise<FinanceActionResult<R>>) {
  const prefix = useContext(Scope);
  return async (input: T): Promise<FinanceActionResult<R>> => {
    if (!prefix) return action(input);
    const command = input as { operationKey?: string; requestId?: string };
    const id = command.operationKey ?? command.requestId;
    if (!id || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)) {
      return { ok: false, code: "INVALID_INPUT", message: "Não foi possível identificar a operação." };
    }
    const key = prefix + id;
    const blocked = { ok: false, code: "CONFLICT",
      message: "Confira a operação anterior no histórico antes de iniciar outra." } as const;
    try {
      const pending = outstanding(prefix);
      if (pending.length && !pending.includes(key) && !window.confirm(
        "Existe outra operação sem resposta. Já conferiu o histórico e deseja registrar uma nova operação independente?",
      )) return blocked;
      localStorage.setItem(key, String(Date.now() + lifetime));
    } catch {
      if (!window.confirm("Este navegador não permite recuperar a tentativa. Confira o histórico se a resposta falhar. Deseja continuar?")) return blocked;
    }
    const result = await action(input);
    if (result.ok) announceFinanceChange();
    if (result.ok || result.code !== "UNAVAILABLE") forget(key);
    return result;
  };
}
