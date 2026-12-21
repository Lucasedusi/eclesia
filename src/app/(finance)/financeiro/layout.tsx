import { createHash } from "node:crypto";
import { FinanceRecovery } from "@/modules/finance/components/finance-recovery";
import { AppShell } from "@/components/layout/app-shell";
import { AdministrativeSkeleton } from "@/components/ui/administrative-skeleton";
import { logoutAction } from "@/modules/auth/actions/auth.actions";
import { Button } from "@/components/ui/button";
import { canManagePayables } from "@/modules/finance/utils/finance-payables";
import { Suspense } from "react";
import { isFinanceMobileRequest } from "@/modules/finance/utils/finance-mobile-request";
import type { Metadata, Viewport } from "next";
import {
  requireFinanceContext,
  listFinanceUnits,
} from "@/modules/finance/services/finance-access.service";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { FinanceShell } from "@/modules/finance/components/finance-shell";
import { todayLocal } from "@/modules/finance/utils/finance-period";
import { FinanceEntrySkeleton } from "@/modules/finance/components/finance-entry-skeleton";
// BrowserTheme keeps the Finance color mounted during streamed transitions.
export const viewport: Viewport = { themeColor: [] };

export const metadata: Metadata = {
  title: "Financeiro",
  applicationName: "Financeiro",
  manifest: "/financeiro.webmanifest",
  icons: {
    icon: [16, 24, 32, 48].map(size => ({
      url: `/identidade/v1-1/financeiro/favicon/financeiro-${size}.png`,
      sizes: `${size}x${size}`,
      type: "image/png",
    })),
    apple: { url: "/financeiro-apple-icon.png?v=1.1", sizes: "180x180", type: "image/png" },
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Financeiro",
  },
};
async function AuthenticatedFinance({
  children,
}: {
  children: React.ReactNode;
}) {
  const context = await requireFinanceContext({
    permission: PERMISSIONS.financeView,
  });
  const units = await listFinanceUnits(context.auth);
  const recoveryScope = createHash("sha256")
    .update(JSON.stringify([context.auth.profile.id, context.churchId]))
    .digest("hex");
  const financeOnly = context.auth.access.role === "ACCOUNTANT";
  const mobileDevice = await isFinanceMobileRequest();
  return (
    <FinanceShell
      administrativeEntry={!financeOnly && <AppShell authContext={context.auth} mobileOnly>
        <AdministrativeSkeleton screen="dashboard" />
      </AppShell>}
      sessionControl={
        financeOnly && (
          <form action={logoutAction}>
            <Button type="submit" variant="secondary">
              Sair
            </Button>
          </form>
        )
      }
      context={{
        name: context.auth.profile.displayName || context.auth.profile.fullName,
        churchName: context.auth.church.name,
        units,
        isChurchAdmin: context.auth.access.role === "ADMIN" && context.auth.access.scope === "CHURCH",
        defaultUnitId: context.congregationId,
        defaultMonth: todayLocal().slice(0, 7),
        mobileDevice,
        financeOnly,
        canUseAccounting: context.auth.permissions.includes(
          PERMISSIONS.financeAccounting,
        ),
        canManagePayables:
          !mobileDevice &&
          (canManagePayables(context.auth) ||
            (financeOnly &&
              units.some(
                (unit) => unit.isHeadquarters && unit.capabilities?.view,
              ))),
      }}
    >
      <FinanceRecovery key={recoveryScope} scope={recoveryScope}>{children}</FinanceRecovery>
    </FinanceShell>
  );
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<FinanceEntrySkeleton />}>
      <AuthenticatedFinance>{children}</AuthenticatedFinance>
    </Suspense>
  );
}
