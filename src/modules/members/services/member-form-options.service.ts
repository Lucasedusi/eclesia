import "server-only";

import { organizationCatalogFetch } from "@/modules/organization/services/organization-catalog-fetch";
import { createClient } from "@/lib/supabase/server";
import { measureServerOperation } from "@/lib/performance/server-performance";
import { PERMISSIONS, hasPermission } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import type { MemberFormCatalog, MemberFormMode, SelectOption } from "../types/member-form.types";

type CongregationRow = { id: string; name: string; city: string | null; state: string | null };
type RoleRow = { id: string; name: string; female_name: string | null; category: string };

function congregationOption(row: CongregationRow): SelectOption {
  return {
    value: row.id,
    label: row.name,
    description: [row.city, row.state].filter(Boolean).join(" - ") || undefined,
  };
}

function roleOption(row: RoleRow): SelectOption {
  return {
    value: row.id,
    label: row.female_name ? `${row.name} / ${row.female_name}` : row.name,
    description: row.category,
  };
}

const catalogErrorMessage = "Algumas opções não puderam ser carregadas. Tente atualizar a página.";

export function getMemberFormCatalog(context: AuthContext, mode: MemberFormMode = "create"): Promise<MemberFormCatalog> {
  return loadMemberFormCatalog(context, mode).catch(() => ({
    congregations: [], roles: [], loadErrorMessage: catalogErrorMessage,
  }));
}

export function memberCatalogScope({ access, church, permissions }: AuthContext) {
  const visibility = [PERMISSIONS.organizationView, PERMISSIONS.membersViewBasic, PERMISSIONS.memberRolesView]
    .map(key => Number(hasPermission(permissions, key))).join("");
  return {
    churchId: church.id,
    accessKey: [access.id, access.role, access.scope, access.congregationId, access.regionId, access.ministryId, visibility].join(":"),
    congregationId: access.scope === "CONGREGATION" ? access.congregationId : null,
    regionId: access.scope === "REGION" ? access.regionId : null,
  };
}

export async function memberCatalogQueries(scope: ReturnType<typeof memberCatalogScope>) {
  const { churchId, accessKey, regionId, congregationId } = scope;
  const supabase = await createClient(organizationCatalogFetch(churchId, accessKey));
  let congregations = supabase.from("congregations").select("id, name, city, state")
    .eq("church_id", churchId).eq("status", "ACTIVE").is("deleted_at", null);
  if (regionId) congregations = congregations.eq("region_id", regionId);
  if (congregationId) congregations = congregations.eq("id", congregationId);

  // Supabase only executes the selected builders when awaited. Both screens
  // use the same projections and ordering to share the authenticated cache.
  return {
    congregations: congregations.order("name").order("id"),
    roles: supabase.from("roles").select("id, name, female_name, category")
      .eq("church_id", churchId).eq("status", "ACTIVE").is("deleted_at", null)
      .order("display_order").order("name").order("id"),
    regions: supabase.from("regions").select("id, name")
      .eq("church_id", churchId).eq("status", "ACTIVE").is("deleted_at", null).order("name").order("id"),
  };
}

async function loadMemberFormCatalog(context: AuthContext, mode: MemberFormMode): Promise<MemberFormCatalog> {
  const queries = await memberCatalogQueries(memberCatalogScope(context));
  const includeRoles = mode === "create" && hasPermission(context.permissions, PERMISSIONS.memberRolesManage);
  const [congregationsResult, rolesResult] = await measureServerOperation(
    "members.form-options",
    () => Promise.all([
      queries.congregations,
      includeRoles ? queries.roles : { data: [], error: null },
    ]),
    { cachedFetches: includeRoles ? 2 : 1, route: mode === "create" ? "/membros/novo" : "/membros/[memberId]/editar" },
  );

  const errors = [congregationsResult.error, rolesResult.error].filter(Boolean);
  if (errors.length) {
    console.error("Erro ao carregar opções de membros:", errors.map((item) => item?.code));
  }

  return {
    congregations: ((congregationsResult.data ?? []) as CongregationRow[]).map(congregationOption),
    roles: ((rolesResult.data ?? []) as RoleRow[]).map(roleOption),
    loadErrorMessage: errors.length ? catalogErrorMessage : undefined,
  };
}
