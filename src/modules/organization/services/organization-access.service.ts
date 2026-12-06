import "server-only";

import { cache } from "react";
import { PERMISSIONS, type PermissionKey } from "@/modules/auth/constants/permissions";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";

export const requireOrganizationAccess = cache(async () => {
  const context = await requireAccessContext(PERMISSIONS.organizationView);
  const isAdministrator = context.access.role === "ADMIN" && context.access.scope === "CHURCH";

  return {
    context,
    isAdministrator,
    canManage: (permission: PermissionKey) => isAdministrator && context.permissions.includes(permission),
  };
});
