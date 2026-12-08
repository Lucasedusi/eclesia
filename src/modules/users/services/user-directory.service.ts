import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { measureServerOperation } from "@/lib/performance/server-performance";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { ACCESS_ROLES, ACCESS_SCOPES, type AccessRole, type AccessScope } from "@/modules/auth/types/auth.types";
import { DIRECTORY_PAGE_SIZE, EMPTY_DIRECTORY_FILTERS, type AccessPage, type AccessSummary, type DirectoryFilters } from "../types/user-management.types";
import { readDirectoryPage, profileSearch } from "../utils/user-directory";

type Client = SupabaseClient<Database>;
const STATUSES = ["ACTIVE", "INACTIVE", "BLOCKED"] as const;
const regularRoles = ACCESS_ROLES.filter(role => role !== "ACCOUNTANT");
const profileFields = "profiles!user_church_access_profile_id_fkey!inner(full_name,display_name,email)" as const;
const profileAccessLinks = "links:user_church_access!user_church_access_profile_id_fkey!inner" as const;

// Only a church-wide administrator can use a privileged read to count or locate
// page IDs. The authenticated client reads every displayed row and congregation.
const getChurchDirectoryIndex = cache(async (churchId: string): Promise<Client | null> => {
  const { access, church } = await requireAccessContext(PERMISSIONS.usersView);
  if (church.id !== churchId || access.churchId !== churchId) throw new Error("USER_DIRECTORY_UNAVAILABLE");
  return access.role === "ADMIN" && access.scope === "CHURCH" && access.status === "ACTIVE" ? createAdminClient() : null;
});

export async function getAccessPage(churchId: string, filters: DirectoryFilters, offset: number) {
  const client: Client = await createClient();
  // Narrow selective searches before ordering access rows. Keep the joined filter for
  // broad matches so pagination has no artificial ceiling and request URLs stay small.
  let profileIds: string[] | undefined;
  if (filters.query) {
    const { data, error } = await measureServerOperation("users.directory.searchProfiles", () => client.from("profiles")
      .select(`id,${profileAccessLinks}()`).eq("links.church_id", churchId).is("links.deleted_at", null)
      .or(profileSearch(filters.query)).limit(DIRECTORY_PAGE_SIZE + 1), { route: "/usuarios", supabaseCalls: 1 });
    if (error || !data) throw new Error("USER_DIRECTORY_UNAVAILABLE");
    if (data.length === 0) return { items: [], next: null };
    if (data.length <= DIRECTORY_PAGE_SIZE) profileIds = data.map(profile => profile.id);
  }
  const index = profileIds ? null : await getChurchDirectoryIndex(churchId);
  // Ordering the profile, role and status together keeps every accountant group contiguous.
  return readDirectoryPage(async (start, size) => {
    if (index) {
      let candidates = index.from("user_church_access").select("id,profiles!user_church_access_profile_id_fkey!inner(full_name)")
        .eq("church_id", churchId).in("role", filters.role ? [filters.role] : ACCESS_ROLES)
        .in("access_scope", ACCESS_SCOPES).is("deleted_at", null);
      if (filters.status) candidates = candidates.eq("status", filters.status);
      if (filters.query) candidates = candidates.or(profileSearch(filters.query), { referencedTable: "profiles" });
      const { data, error } = await measureServerOperation("users.directory.pageIds", () => candidates
        .order("profiles(full_name)").order("profile_id").order("role").order("status").order("created_at").order("id")
        .range(start, start + size - 1), { route: "/usuarios", supabaseCalls: 1 });
      if (error?.code === "PGRST103" || data?.length === 0) return [];
      if (error || !data) throw new Error("USER_DIRECTORY_UNAVAILABLE");
      // The authenticated PostgREST ID filter goes into the URL. Bound its length even
      // when one accountant has enough units to span several directory pages.
      const batches = [];
      for (let i = 0; i < data.length; i += 60) {
        const ids = data.slice(i, i + 60).map(item => item.id);
        batches.push(readRows(0, ids.length, ids));
      }
      return (await Promise.all(batches)).flat();
    }
    return readRows(start, size);
  }, offset, DIRECTORY_PAGE_SIZE);

  async function readRows(start: number, size: number, ids?: string[]) {
    let query = client.from("user_church_access")
      .select(`id,profile_id,role,access_scope,status,congregations!user_church_access_congregation_id_fkey(name),${profileFields}`)
      .eq("church_id", churchId).in("role", filters.role ? [filters.role] : ACCESS_ROLES)
      .in("access_scope", ACCESS_SCOPES).is("deleted_at", null);
    if (filters.status) query = query.eq("status", filters.status);
    if (ids) query = query.in("id", ids);
    if (profileIds) query = query.in("profile_id", profileIds);
    else if (filters.query) query = query.or(profileSearch(filters.query), { referencedTable: "profiles" });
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
  }
}

export const getInitialAccessPage = cache((churchId: string) => getAccessPage(churchId, EMPTY_DIRECTORY_FILTERS, 0));

export async function getAccessTotals(churchId: string, initial?: AccessPage) {
  if (initial?.next === null) return { total: initial.items.length, active: initial.items.filter(item => item.status === "ACTIVE").length };
  const client: Client = await getChurchDirectoryIndex(churchId) ?? await createClient();
  const ordinary = () => client.from("user_church_access").select("id", { head: true, count: "exact" })
    .eq("church_id", churchId).in("role", regularRoles).in("access_scope", ACCESS_SCOPES).is("deleted_at", null);
  const counts = await measureServerOperation("users.totals", () => Promise.all([
    ordinary(), ordinary().eq("status", "ACTIVE"),
    ...STATUSES.map(status => client.from("profiles").select(`id,${profileAccessLinks}()`, { head: true, count: "exact" })
      .eq("links.church_id", churchId).eq("links.role", "ACCOUNTANT").in("links.access_scope", ACCESS_SCOPES)
      .eq("links.status", status).is("links.deleted_at", null)),
  ]), { route: "/usuarios", supabaseCalls: 5 });
  const [regular, activeRegular, active, inactive, blocked] = counts.map(result => {
    if (result.error || result.count === null) throw new Error("USER_COUNTS_UNAVAILABLE");
    return result.count;
  });
  return { total: regular + active + inactive + blocked, active: activeRegular + active };
}
