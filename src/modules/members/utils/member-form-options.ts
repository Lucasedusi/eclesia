import { PERMISSIONS, hasPermission } from "@/modules/auth/constants/permissions";
import type { MemberEditSubmission, MemberFormData } from "../types/member-form.types";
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

// update_member_atomic replaces the entire identity when any of its keys is
// present. Omit unchanged blocks but preserve explicit clears.
export function memberEditSubmission(data: MemberFormData, original: MemberFormData): MemberEditSubmission {
  const { cpf, rg, issuing_agency, pastoral_notes, ...fields } = data;
  const identityChanged = cpf !== original.cpf || rg !== original.rg || issuing_agency !== original.issuing_agency;
  return {
    ...fields,
    ...(identityChanged ? { cpf, rg, issuing_agency } : {}),
    ...(pastoral_notes !== original.pastoral_notes ? { pastoral_notes } : {}),
  };
}
