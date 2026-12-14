"use client";

import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFinanceDesktop } from "../hooks/use-finance-desktop";
import { useFinanceNavigation } from "./finance-shell";

// The owner is the current page. No persistence across tabs, sessions or tenants.
const RuleDraftContext = createContext<((dirty: boolean) => void) | null>(null);

export function useRetainRuleDraft(dirty: boolean) {
  const report = useContext(RuleDraftContext);
  useLayoutEffect(() => {
    if (!dirty || !report) return;
    report(true);
    return () => report(false);
  }, [dirty, report]);
}

export function FinanceDesktopAccess({ title, message, children, mobileDevice = false }: {
  title: string;
  message: string;
  children?: ReactNode;
  mobileDevice?: boolean;
}) {
  const desktop = useFinanceDesktop();
  const [hasDraft, setHasDraft] = useState(false);
  const navigation = useFinanceNavigation();
  const search = useSearchParams();

  function back() {
    const params = new URLSearchParams();
    for (const key of ["unidade", "mes"]) {
      const value = search.get(key);
      if (value) params.set(key, value);
    }
    navigation.navigate(`/financeiro${params.size ? `?${params}` : ""}`);
  }

  const blocked = mobileDevice || !desktop;
  return <>
    {blocked && <section className="card stack finance-desktop-notice">
      <Monitor size={30} aria-hidden="true" />
      <h1>{title}</h1>
      <p className="muted">{message}</p>
      <Button variant="outline" onClick={back} disabled={navigation.isPending}>Voltar à visão geral</Button>
    </section>}
    {!mobileDevice && (desktop || hasDraft) && (
      <RuleDraftContext value={setHasDraft}>
        <div className="finance-desktop-only" hidden={!desktop} inert={!desktop}>
          {children}
        </div>
      </RuleDraftContext>
    )}
  </>;
}
