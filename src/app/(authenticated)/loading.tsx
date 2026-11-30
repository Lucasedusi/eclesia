import { Suspense } from "react";
import { AdministrativeRouteSkeleton } from "@/components/ui/administrative-route-skeleton";
import { PageSkeleton } from "@/components/ui/page-skeleton";

export default function AuthenticatedRouteLoading() {
  return <Suspense fallback={<PageSkeleton />}>
    <AdministrativeRouteSkeleton><PageSkeleton /></AdministrativeRouteSkeleton>
  </Suspense>;
}
