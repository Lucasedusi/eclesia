"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { UserCheck, Users } from "lucide-react";
import { loadAccessTotals } from "../actions/user-directory.actions";
import * as S from "./user-management.styles";

const Workspace = createContext<{ revision: number; totalsRevision: number; accessSaved: (impact: string | undefined) => void }>({ revision: 0, totalsRevision: 0, accessSaved: () => {} });
export const useUserWorkspace = () => useContext(Workspace);

export function UserWorkspace({ children }: { children: ReactNode }) {
  const [revision, setRevision] = useState(0);
  const [totalsRevision, setTotalsRevision] = useState(0);
  function accessSaved(impact: string | undefined) {
    if (impact === "details") return;
    setRevision(current => current + 1);
    if (impact === "totals") setTotalsRevision(current => current + 1);
  }
  return <Workspace.Provider value={{ revision, totalsRevision, accessSaved }}>{children}</Workspace.Provider>;
}

export function AccessStats({ initial }: { initial: { total: number; active: number } | null }) {
  const { totalsRevision: revision } = useUserWorkspace();
  const [update, setUpdate] = useState<{ revision: number; totals: typeof initial } | null>(null);
  useEffect(() => {
    if (!revision) return;
    let current = true;
    void loadAccessTotals().catch(() => null).then(totals => { if (current) setUpdate({ revision, totals }); });
    return () => { current = false; };
  }, [revision]);
  const totals = revision === 0 ? initial : update?.revision === revision ? update.totals : undefined;
  const placeholder = totals === undefined ? "…" : "—";
  return <>
    <S.Stat><span><Users size={20} /></span><div><strong>{totals?.total ?? placeholder}</strong><small>acessos cadastrados</small></div></S.Stat>
    <S.Stat><span><UserCheck size={20} /></span><div><strong>{totals?.active ?? placeholder}</strong><small>acessos ativos</small></div></S.Stat>
  </>;
}
