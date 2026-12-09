import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { ACCESS_ROLES, ACCESS_SCOPES, scopeAllowsPermission, type AccessRole, type AuthContext } from "@/modules/auth/types/auth.types";
import { DIRECTORY_PAGE_SIZE, type AccessDetails, type InvitationPage } from "../types/user-management.types";
import { getUserFinanceAssignment } from "./user-finance.service";

type Client = SupabaseClient<Database>;
async function allOptions<T>(read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const items: T[] = [];
  const size = 200;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await read(offset, offset + size - 1);
    if (error || !data) throw new Error("USER_OPTIONS_UNAVAILABLE");
    items.push(...data);
    if (data.length < size) return items;
  }
}

export const getUserCongregations = cache(async (churchId: string) => {
  const client: Client = await createClient();
  return allOptions((from, to) => client.from("congregations").select("id,name")
    .eq("church_id", churchId).eq("status", "ACTIVE").is("deleted_at", null).order("name").order("id").range(from, to));
});

export const getPendingInvitations = cache(async (churchId: string, page: number): Promise<InvitationPage> => {
  const client: Client = await createClient();
  const offset = (page - 1) * DIRECTORY_PAGE_SIZE;
  const { data, error, count } = await client.from("church_invitations").select(
    "id,invited_name,email,role,access_scope,congregations!church_invitations_congregation_id_fkey(name),accountant_invitation_units(congregations(name,status,deleted_at))",
    { count: "exact" },
  ).eq("church_id", churchId).eq("status", "PENDING").is("deleted_at", null)
    .in("role", ACCESS_ROLES).in("access_scope", ACCESS_SCOPES).gt("expires_at", new Date().toISOString())
    .order("invited_at", { ascending: false }).order("id").range(offset, offset + DIRECTORY_PAGE_SIZE - 1);
  if (error?.code === "PGRST103" && page > 1) return getPendingInvitations(churchId, 1);
  if (error || count === null || !data) throw new Error("INVITATIONS_UNAVAILABLE");
  return { total: count, page, items: data.map(row => ({
    id: row.id, name: row.invited_name, email: row.email, role: row.role as AccessRole,
    targetName: row.role === "ACCOUNTANT" && row.accountant_invitation_units.length
      ? row.accountant_invitation_units.map(({ congregations: unit }) => unit && !unit.deleted_at && unit.status === "ACTIVE" ? unit.name : "Congregação indisponível").join(", ")
      : row.access_scope === "CHURCH" ? "Toda a igreja" : row.congregations?.name ?? "Escopo indisponível",
  })) };
});

export async function getAccessDetails(context: AuthContext, id: string): Promise<AccessDetails> {
  const canUpdateAccess = context.permissions.includes(PERMISSIONS.usersUpdateAccess);
  const canManage = context.permissions.includes(PERMISSIONS.usersManagePermissions);
  const canFinance = context.permissions.includes(PERMISSIONS.financeSettings);
  if (!canUpdateAccess && !canManage && !canFinance) throw new Error("ACCESS_DETAILS_UNAVAILABLE");

  const client: Client = await createClient();
  const { data: row, error } = await client.from("user_church_access").select("id,profile_id,role,access_scope,status,congregation_id,notes")
    .eq("church_id", context.church.id).eq("id", id).in("role", ACCESS_ROLES).in("access_scope", ACCESS_SCOPES)
    .is("deleted_at", null).maybeSingle();
  if (error || !row) throw new Error("ACCESS_DETAILS_UNAVAILABLE");
  const canManagePermissions = canManage && row.role !== "ACCOUNTANT";
  const loadFinance = canFinance && row.role !== "ADMIN" && row.role !== "ACCOUNTANT" && row.access_scope === "CHURCH" && row.status === "ACTIVE";
  if (!canUpdateAccess && !canManagePermissions && !loadFinance) throw new Error("ACCESS_DETAILS_UNAVAILABLE");

  // React streams this promise separately from the editable fields.
  const finance = loadFinance ? getUserFinanceAssignment(context, id).catch(() => "unavailable" as const) : null;
  const [group, congregations, permissions, overrides] = await Promise.all([
    canUpdateAccess && row.role === "ACCOUNTANT" ? allOptions((from, to) => client.from("user_church_access").select("id,congregation_id")
      .eq("church_id", context.church.id).eq("profile_id", row.profile_id).eq("role", "ACCOUNTANT").eq("status", row.status)
      .is("deleted_at", null).order("id").range(from, to)) : [row],
    canUpdateAccess ? getUserCongregations(context.church.id) : [],
    canManagePermissions ? allOptions((from, to) => client.from("permissions").select("key,name,module")
      .eq("status", "ACTIVE").is("deleted_at", null).order("module").order("name").order("key").range(from, to)) : [],
    canManagePermissions ? allOptions((from, to) => client.from("user_permission_overrides")
      .select("effect,permissions!user_permission_overrides_permission_id_fkey(key),owner:user_church_access!user_permission_overrides_access_id_fkey!inner()")
      .eq("owner.church_id", context.church.id).is("owner.deleted_at", null)
      .eq("access_id", id).is("deleted_at", null).order("id").range(from, to)) : [],
  ]);
  return {
    id, role: row.role as AccessDetails["role"], scope: row.access_scope as AccessDetails["scope"], status: row.status as AccessDetails["status"],
    congregationId: row.congregation_id, notes: canUpdateAccess ? row.notes : null,
    accessIds: canUpdateAccess ? group.map(access => access.id) : [],
    accountantUnits: canUpdateAccess && row.role === "ACCOUNTANT" ? group.flatMap(access => access.congregation_id ? [access.congregation_id] : []) : [],
    congregations, canUpdateAccess, canManagePermissions, permissions,
    overrides: Object.fromEntries(overrides.flatMap(item => item.permissions && scopeAllowsPermission(row.access_scope, item.permissions.key)
      && (item.effect === "ALLOW" || item.effect === "DENY") ? [[item.permissions.key, item.effect]] : [])),
    finance,
  };
}
