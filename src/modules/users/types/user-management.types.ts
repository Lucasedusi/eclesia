import type { AccessRole, AccessScope, AccessStatus } from "@/modules/auth/types/auth.types";
import type { UserFinanceAssignment } from "./user-finance.types";

export type DirectoryFilters = { query: string; role: AccessRole | ""; status: AccessStatus | "" };
export type AccessSummary = {
  id: string; name: string; email: string; role: AccessRole; scope: AccessScope;
  status: AccessStatus; targetName: string;
};
export type AccessPage = { items: AccessSummary[]; next: number | null };
export type ScopeOption = { id: string; name: string };
export type PermissionOption = { key: string; name: string; module: string };
export type AccessDetails = {
  id: string; role: AccessRole; scope: AccessScope; status: AccessStatus;
  congregationId: string | null; notes: string | null;
  accessIds: string[]; accountantUnits: string[]; congregations: ScopeOption[];
  overrides: Record<string, "ALLOW" | "DENY">; permissions: PermissionOption[];
  canUpdateAccess: boolean; canManagePermissions: boolean;
  finance: Promise<{ authorizationUnitId: string; assignment: UserFinanceAssignment } | null | "unavailable"> | null;
};
export type InvitationItem = { id: string; name: string; email: string; role: AccessRole; targetName: string };
export type InvitationPage = { items: InvitationItem[]; total: number; page: number };
export const DIRECTORY_PAGE_SIZE = 20;
export const EMPTY_DIRECTORY_FILTERS: DirectoryFilters = { query: "", role: "", status: "" };
