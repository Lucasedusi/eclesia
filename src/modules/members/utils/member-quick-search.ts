import { PERMISSIONS, hasPermission } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { normalizeMemberSearch } from "./member-list-search";

export function canQuickSearchMembers({ access, permissions, church }: AuthContext) {
  return access.role !== "ACCOUNTANT" && access.churchId === church.id
    && hasPermission(permissions, PERMISSIONS.membersViewBasic)
    && (access.scope === "CHURCH" || (access.scope === "CONGREGATION" && Boolean(access.congregationId)));
}

export function quickSearchTerm(input: string) {
  const term = normalizeMemberSearch(input);
  return term.length >= 3 ? term : "";
}
