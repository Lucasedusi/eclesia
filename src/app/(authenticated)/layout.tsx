import type { Metadata, Viewport } from "next";
import { APP_CONFIG } from "@/constants/app";
import { Suspense } from "react";
import { AdministrativeEntryFallback } from "@/components/navigation/mobile-transition";
import { AppShell } from "@/components/layout/app-shell";
import { AuthenticatedShellSkeleton } from "@/components/ui/page-skeleton";
import RouteLoading from "./loading";
import { accessVersion, requireAccessContext } from "@/modules/auth/services/access-context.service";

export const viewport: Viewport = { viewportFit: "cover", themeColor: [] };
export const metadata: Metadata = {
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: APP_CONFIG.name },
};

async function AuthenticatedShell({ children }: { children: React.ReactNode }) {
  const context = await requireAccessContext();
  return (
    <>
      <span hidden data-admin-access={accessVersion(context)} />
      <AppShell authContext={context}>{children}</AppShell>
    </>
  );
}

export default function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<AdministrativeEntryFallback><AuthenticatedShellSkeleton><RouteLoading /></AuthenticatedShellSkeleton></AdministrativeEntryFallback>}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
