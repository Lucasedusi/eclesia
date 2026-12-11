import { AdministrativeReady } from "@/components/navigation/administrative-ready";
import { Suspense, type ReactNode } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { DashboardIndicatorsSkeleton } from "@/components/ui/administrative-skeleton";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { DashboardCards } from "@/modules/dashboard/components/dashboard-cards";
import { DashboardRanking } from "@/modules/dashboard/components/dashboard-ranking";
import { LoginDashboardReady } from "@/modules/dashboard/components/login-dashboard-ready";
import { getDashboardSummary, type DashboardSummary } from "@/modules/dashboard/services/dashboard.service";

import "@/modules/dashboard/components/dashboard.css";

async function DashboardIndicators() {
  const context = await requireAccessContext(PERMISSIONS.dashboardView);
  let summary: DashboardSummary | null;
  try {
    summary = await getDashboardSummary(context);
  } catch {
    return <>
      <PageHeader className="church-dashboard-heading" title="Visão geral" subtitle={context.church.name} />
      <p role="alert">Não foi possível carregar os indicadores do Dashboard. Atualize a página para tentar novamente.</p>
    </>;
  }
  const loginTiming = process.env.VERCEL_TARGET_ENV === "staging" && <LoginDashboardReady />;
  if (!summary) return <>
    {loginTiming}
    <AdministrativeReady screen="dashboard" />
    <PageHeader className="church-dashboard-heading" title="Visão geral" subtitle={context.church.name} />
    <p className="church-dashboard-empty">Seu perfil não possui indicadores disponíveis neste painel.</p>
  </>;
  const field = context.access.scope === "CHURCH";
  return <>
    {loginTiming}
    <AdministrativeReady screen="dashboard" />
    <PageHeader className="church-dashboard-heading" title="Visão geral" subtitle={field ? context.church.name : summary.congregationName ?? "Minha congregação"} />
    <div className="church-dashboard-grid" data-organization={summary.congregations !== null && summary.regions !== null}>
      <DashboardCards summary={summary} />
      <DashboardRanking congregations={summary.congregations} regions={summary.regions}
        roles={field ? summary.fieldRoles : summary.roles} total={summary.total} />
    </div>
  </>;
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <div className="church-dashboard">
    <Suspense fallback={<DashboardIndicatorsSkeleton />}>
      <DashboardIndicators />
    </Suspense>
    <div className="church-dashboard-birthdays">{children}</div>
  </div>;
}
