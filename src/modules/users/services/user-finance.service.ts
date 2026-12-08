import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { measureServerOperation } from "@/lib/performance/server-performance";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { listFinanceUnits } from "@/modules/finance/services/finance-access.service";

export async function getUserFinanceAssignment(auth: AuthContext, accessId: string) {
  if (!auth.permissions.includes(PERMISSIONS.usersView) || !auth.permissions.includes(PERMISSIONS.financeSettings)) return null;
  const meta = { route: "/usuarios", supabaseCalls: 1 };
  const units = await measureServerOperation("users.editor.finance.units", () => listFinanceUnits(auth), meta);
  const authorized = units.find(unit => unit.capabilities?.manageSettings);
  if (!authorized) return null;

  // Assignments have no authenticated SELECT grant. The authenticated finance RPC above
  // authorizes the caller. Recheck the target's tenant, scope and profile in the same read as its assignment.
  const admin: SupabaseClient<Database> = createAdminClient();
  const data = await measureServerOperation("users.editor.finance.assignment", async () => {
    const result = await admin.from("user_church_access")
      .select("id,profile:profiles!user_church_access_profile_id_fkey!inner(),assignment:financial_operational_assignments!financial_operational_assignments_church_id_access_id_fkey(congregation_id)")
      .eq("church_id", auth.church.id).eq("id", accessId).eq("access_scope", "CHURCH")
      .in("role", ["SECRETARY", "TREASURER", "VIEWER"]).eq("status", "ACTIVE").is("deleted_at", null)
      .eq("profile.status", "ACTIVE").is("profile.deleted_at", null)
      .eq("assignment.church_id", auth.church.id).is("assignment.deleted_at", null).maybeSingle();
    if (result.error) throw new Error("FINANCE_ASSIGNMENT_UNAVAILABLE");
    return result.data;
  }, meta);
  if (!data) return null;
  return {
    authorizationUnitId: authorized.id,
    assignment: { accessId: data.id, unitId: data.assignment[0]?.congregation_id ?? null, units: units.map(({ id, name }) => ({ id, name })) },
  };
}
