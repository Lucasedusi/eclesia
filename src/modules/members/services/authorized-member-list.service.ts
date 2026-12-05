import "server-only";

import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { measureServerOperation } from "@/lib/performance/server-performance";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import type { MemberListItem, MemberListParams, MemberListResult } from "../types/member.types";

export function memberListScopeKey(context: AuthContext) {
  const { access } = context;
  const scope = [access.id, access.scope, access.congregationId, access.regionId, access.role, [...context.permissions].sort()];
  return createHash("sha256").update(JSON.stringify(scope)).digest("hex");
}

export async function getAuthorizedMemberList(params: MemberListParams, request: {
  accessId: string; scopeKey: string; recount: boolean;
}) {
  let items: MemberListItem[] = [];
  let total: Promise<number | null> = Promise.resolve(null);

  const context = await requireAccessContext(PERMISSIONS.membersViewBasic, async (supabase, preferredChurchId) => {
    const args = { p_preferred_church_id: preferredChurchId, p_expected_access_id: request.accessId, p_params: params };
    const meta = { supabaseCalls: 1, route: "/membros" };
    if (request.recount) {
      total = measureServerOperation("members.count", async () => {
        const { data, error } = await supabase.rpc("get_member_list_with_access_context", { ...args, p_count_only: true });
        if (error) throw new Error("Não foi possível contar os membros.");
        return typeof data === "number" ? data : null;
      }, meta).catch(() => null);
    }

    const payload = await measureServerOperation("members.list-authorized", async () => {
      const { data, error } = await supabase.rpc("get_member_list_with_access_context", { ...args, p_count_only: false });
      if (error || !data || !Array.isArray(data.rows)) throw new Error("Não foi possível carregar os membros.");
      return data as { rows: MemberListItem[]; access_context: unknown };
    }, meta);
    items = payload.rows;
    return payload.access_context;
  });
  if (memberListScopeKey(context) !== request.scopeKey || context.access.id !== request.accessId) redirect("/membros");

  const rows: MemberListResult = { items: items.slice(0, params.pageSize), page: params.page, hasNextPage: items.length > params.pageSize };
  return { rows, total };
}
