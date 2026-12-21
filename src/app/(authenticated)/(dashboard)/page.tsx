import type { Metadata } from "next";
import { AdministrativeReady } from "@/components/navigation/administrative-ready";
import { DashboardBirthdaysSkeleton } from "@/components/ui/administrative-skeleton";
import { Suspense } from "react";
import { getDashboardAccess } from "@/modules/dashboard/services/dashboard-access.service";
import { DashboardBirthdays, type DashboardParams } from "@/modules/dashboard/components/dashboard-birthdays";
import { dashboardAudience } from "@/modules/dashboard/dashboard";

export const metadata: Metadata = { title: "Painel" };

async function BirthdayContent({ searchParams }: { searchParams: DashboardParams }) {
  const context = await getDashboardAccess();
  if (!dashboardAudience(context)) return <AdministrativeReady screen="dashboard" part="birthdays" />;
  return <DashboardBirthdays context={context} searchParams={searchParams} />;
}

export default function DashboardPage({ searchParams }: { searchParams: DashboardParams }) {
  return <>
    {/* The indicators live in the layout. Give the router a scroll target above the birthday panel. */}
    <span className="church-dashboard-start" aria-hidden="true" />
    <Suspense fallback={<DashboardBirthdaysSkeleton />}>
      <BirthdayContent searchParams={searchParams} />
    </Suspense>
  </>;
}
