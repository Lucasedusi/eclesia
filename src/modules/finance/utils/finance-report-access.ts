import type { FinanceContext } from "../types/finance.types";
import type { AuthContext } from "@/modules/auth/types/auth.types";

function isActiveFinanceAdmin(auth: AuthContext) {
  return (
    auth.profile.status === "ACTIVE" &&
    auth.access.status === "ACTIVE" &&
    auth.access.role === "ADMIN" &&
    auth.access.scope === "CHURCH"
  );
}

export function hasFinanceAdminAccess(context: FinanceContext) {
  return context.capabilities.view && isActiveFinanceAdmin(context.auth);
}

export function hasInformativeReportRole(auth: AuthContext) {
  return isActiveFinanceAdmin(auth) || (auth.profile.status === "ACTIVE" &&
    auth.access.status === "ACTIVE" && auth.access.role === "ACCOUNTANT");
}

export function canViewInformativeReport(context: FinanceContext) {
  return context.capabilities.view && hasInformativeReportRole(context.auth);
}
