"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, type ReactNode } from "react";
import type { OrganizationData, OrganizationTab, PositionPage } from "../types/organization.types";
import { OrganizationManagement } from "./organization-management";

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
      {activeTab !== "positions" && <OrganizationManagement key={activeTab} data={data} activeTab={activeTab} />}
      {children}
    </CatalogContext>
  );
}

export function PositionsWorkspace({ initial }: { initial: PositionPage | null }) {
  const data = useContext(CatalogContext);
  if (!data) throw new Error("ORGANIZATION_DATA_LOAD_FAILED");
  return <OrganizationManagement data={data} activeTab="positions" initialPositions={initial} />;
}
