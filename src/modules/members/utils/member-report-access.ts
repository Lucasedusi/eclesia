import { hasPermission, PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";

export function canExportMembers({ permissions }: AuthContext) {
  return [PERMISSIONS.membersExport, PERMISSIONS.membersViewBasic, PERMISSIONS.membersViewFull]
    .every(permission => hasPermission(permissions, permission));
}

export function canExportRoleSummary(context: AuthContext) {
  const { access, permissions } = context;
  return canExportMembers(context)
    && hasPermission(permissions, PERMISSIONS.memberRolesView)
    && hasPermission(permissions, PERMISSIONS.organizationView)
    && (access.scope === "CHURCH" || (access.scope === "CONGREGATION" && Boolean(access.congregationId)));
}
