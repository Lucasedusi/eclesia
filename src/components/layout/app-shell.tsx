import type { ReactNode } from "react";
import { canAccessNavigationItem, mobileNavigation } from "@/constants/navigation";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { AppHeader } from "./app-header";
import { AdminShellFrame } from "./admin-shell-frame";

export function AppShell({ authContext, children, mobileOnly = false }: {
  authContext: AuthContext;
  children: ReactNode;
  mobileOnly?: boolean;
}) {
  const hrefs = mobileNavigation.filter(item => canAccessNavigationItem(authContext, item)).map(item => item.href);
  return <AdminShellFrame header={<AppHeader authContext={authContext} />} navigationHrefs={hrefs}
    sidebarContext={mobileOnly ? undefined : {
      access: authContext.access, permissions: authContext.permissions,
      church: { id: authContext.church.id, name: authContext.church.name },
    }}>
    {children}
  </AdminShellFrame>;
}
