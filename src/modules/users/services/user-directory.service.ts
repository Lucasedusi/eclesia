import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { measureServerOperation } from "@/lib/performance/server-performance";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { ACCESS_ROLES, ACCESS_SCOPES, type AccessRole, type AccessScope } from "@/modules/auth/types/auth.types";
import { DIRECTORY_PAGE_SIZE, EMPTY_DIRECTORY_FILTERS, type AccessPage, type AccessSummary, type DirectoryFilters } from "../types/user-management.types";
import { readDirectoryPage, profileSearch } from "../utils/user-directory";

const profileFields = "profiles!user_church_access_profile_id_fkey!inner(full_name,display_name,email)" as const;

const getDirectoryClient = cache(async (churchId: string): Promise<SupabaseClient<Database>> => {
  const { access, church } = await requireAccessContext(PERMISSIONS.usersView);
  if (church.id !== churchId || access.churchId !== churchId) throw new Error("USER_DIRECTORY_UNAVAILABLE");
  return createClient();
});

export async function getAccessPage(churchId: string, filters: DirectoryFilters, offset: number) {
  const client = await getDirectoryClient(churchId);
  // Keep each accountant's units contiguous, including when the group crosses a batch boundary.
  return readDirectoryPage(async (start, size) => {
    let query = client.from("user_church_access")
      .select(`id,profile_id,role,access_scope,status,congregations!user_church_access_congregation_id_fkey(name),${profileFields}`)
      .eq("church_id", churchId).in("role", filters.role ? [filters.role] : ACCESS_ROLES)
      .in("access_scope", ACCESS_SCOPES).is("deleted_at", null).is("profiles.deleted_at", null)
      .eq("congregations.church_id", churchId).is("congregations.deleted_at", null);
    if (filters.status) query = query.eq("status", filters.status);
    if (filters.query) query = query.or(profileSearch(filters.query), { referencedTable: "profiles" });
    const { data, error } = await measureServerOperation("users.directory", () => query.order("profiles(full_name)")
      .order("profile_id").order("role").order("status").order("created_at").order("id").range(start, start + size - 1),
      { route: "/usuarios", supabaseCalls: 1 });
    if (error?.code === "PGRST103") return [];
    if (error || !data) throw new Error("USER_DIRECTORY_UNAVAILABLE");
    return data.map(row => ({
      id: row.id, profileId: row.profile_id, name: row.profiles.full_name ?? row.profiles.display_name ?? "Usuário",
      email: row.profiles.email ?? "", role: row.role as AccessRole, scope: row.access_scope as AccessScope,
      status: row.status as AccessSummary["status"],
      targetName: row.access_scope === "CHURCH" ? "Toda a igreja" : row.congregations?.name ?? "Congregação indisponível",
    }));
  }, offset, DIRECTORY_PAGE_SIZE);
}

export const getInitialAccessPage = cache((churchId: string) => getAccessPage(churchId, EMPTY_DIRECTORY_FILTERS, 0));

export async function getAccessTotals(churchId: string, initial?: AccessPage) {
  if (initial?.next === null) return { total: initial.items.length, active: initial.items.filter(item => item.status === "ACTIVE").length };
  const client = await getDirectoryClient(churchId);
  const { data, error } = await measureServerOperation("users.totals",
    () => client.rpc("get_user_access_totals", { p_church_id: churchId }).single(),
    { route: "/usuarios", supabaseCalls: 1 });
  if (error || !data) throw new Error("USER_COUNTS_UNAVAILABLE");
  return { total: data.total, active: data.active };
}
