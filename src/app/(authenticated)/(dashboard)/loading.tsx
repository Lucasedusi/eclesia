import { DashboardBirthdaysSkeleton } from "@/components/ui/administrative-skeleton";

export default function LoadingDashboardPage() {
  return <>
    <span className="church-dashboard-start" aria-hidden="true" />
    <DashboardBirthdaysSkeleton />
  </>;
}
