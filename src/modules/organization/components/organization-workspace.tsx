"use client";

import { AdministrativeReady } from "@/components/navigation/administrative-ready";
import { usePathname } from "next/navigation";
import { createContext, useContext, type ReactNode } from "react";
import type { OrganizationData, OrganizationTab, PositionPage } from "../types/organization.types";
import { ResultsSkeleton } from "@/components/ui/results-skeleton";
import * as S from "./organization.styles";
import { OrganizationManagement, OrganizationStats } from "./organization-management";

function tabFromPathname(pathname: string): OrganizationTab {
  if (pathname.endsWith("/congregacoes")) return "congregations";
  if (pathname.endsWith("/cargos")) return "positions";
  return "regions";
}

const CatalogContext = createContext<OrganizationData | null>(null);

export function OrganizationWorkspace({ data, children }: { data: OrganizationData; children: ReactNode }) {
  const pathname = usePathname();
  const activeTab = tabFromPathname(pathname);
  return (
    <CatalogContext value={data}>
      {activeTab !== "positions" && <AdministrativeReady screen={activeTab} />}
      {activeTab !== "positions" && <OrganizationManagement key={activeTab} data={data} activeTab={activeTab} />}
      {children}
    </CatalogContext>
  );
}

export function PositionsLoading() {
  const data = useContext(CatalogContext);
  return <S.Module>
    {data && <OrganizationStats data={data} />}
    <S.Panel>
      <S.PanelHeader><div><h2>Cargos</h2><p>Organize os cargos dos membros.</p></div></S.PanelHeader>
      <ResultsSkeleton label="Preparando lista de cargos" columns={7} />
    </S.Panel>
  </S.Module>;
}

export function PositionsWorkspace({ initial }: { initial: PositionPage | null }) {
  const data = useContext(CatalogContext);
  if (!data) throw new Error("ORGANIZATION_DATA_LOAD_FAILED");
  return <>
    {initial && <AdministrativeReady screen="positions" />}
    <OrganizationManagement data={data} activeTab="positions" initialPositions={initial} />
  </>;
}
