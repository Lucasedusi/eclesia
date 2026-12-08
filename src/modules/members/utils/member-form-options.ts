import { PERMISSIONS, hasPermission } from "@/modules/auth/constants/permissions";
import type { AdministrativeAccessSummary } from "@/modules/auth/types/auth.types";

export function getMemberFormDisplayOptions(context: AdministrativeAccessSummary) {
  return {
    accessId: context.access.id,
    churchName: context.church.name,
    canManageSensitiveIdentity: hasPermission(context.permissions, PERMISSIONS.membersManageSensitiveIdentity),
    canEditPastoralNotes: hasPermission(context.permissions, PERMISSIONS.membersEditPastoralNotes),
    canManageRoles: hasPermission(context.permissions, PERMISSIONS.memberRolesManage),
  };
}
