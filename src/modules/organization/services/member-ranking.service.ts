import "server-only";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { dashboardAudience } from "@/modules/dashboard/dashboard";
import { getDashboardSummary } from "@/modules/dashboard/services/dashboard.service";
import type { MemberCounts } from "../utils/member-ranking";

export function canRankMembers(context: AuthContext) {
  return context.permissions.includes(PERMISSIONS.organizationView) && dashboardAudience(context) === "field";
}

// The dashboard RPC already checks the selected access and counts eligible members under RLS.
export async function readMemberCounts(context: AuthContext, group: "regions" | "congregations"): Promise<MemberCounts> {
  if (!canRankMembers(context)) throw new Error("RANKING_UNAVAILABLE");
  const rows = (await getDashboardSummary(context))?.[group];
  if (!rows) throw new Error("RANKING_UNAVAILABLE");
  return Object.fromEntries(rows.map(row => [row.id, row.count]));
}
