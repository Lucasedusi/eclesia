import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { OrganizationTabs } from "@/modules/organization/components/organization-tabs";
import { OrganizationWorkspace } from "@/modules/organization/components/organization-workspace";
import { getOrganizationData } from "@/modules/organization/services/organization.service";
import LoadingEcclesiasticalStructure from "./loading";

async function EcclesiasticalStructureContent({ children }: { children: React.ReactNode }) {
  const data = await getOrganizationData();
  return (
    <>
      <PageHeader
        title="Estrutura eclesiástica"
        subtitle="Organize Regionais, Congregações e Cargos eclesiásticos."
        badge="Administração"
      />
      <OrganizationTabs />
      <OrganizationWorkspace data={data}>{children}</OrganizationWorkspace>
    </>
  );
}

export default function EcclesiasticalStructureLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <Suspense fallback={<LoadingEcclesiasticalStructure />}>
      <EcclesiasticalStructureContent>{children}</EcclesiasticalStructureContent>
    </Suspense>
  );
}
