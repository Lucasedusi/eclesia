import { AdministrativeReady } from "@/components/navigation/administrative-ready";
import { DashboardBirthdaysSkeleton } from "@/components/ui/administrative-skeleton";
import { Suspense } from "react";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { DashboardBirthdays, type DashboardParams } from "@/modules/dashboard/components/dashboard-birthdays";
import { dashboardAudience } from "@/modules/dashboard/dashboard";

async function BirthdayContent({ searchParams }: { searchParams: DashboardParams }) {
  const context = await requireAccessContext(PERMISSIONS.dashboardView);
  if (!dashboardAudience(context)) return <AdministrativeReady screen="dashboard" part="birthdays" />;
  return <DashboardBirthdays context={context} searchParams={searchParams} />;
}

export default function DashboardPage({ searchParams }: { searchParams: DashboardParams }) {
  return <Suspense fallback={<DashboardBirthdaysSkeleton />}>
    <BirthdayContent searchParams={searchParams} />
  </Suspense>;
}
