import "server-only";
import { redirect } from "next/navigation";
import { measureServerOperation } from "@/lib/performance/server-performance";
import { getRenderClient } from "@/lib/supabase/render-client";
import { hasPermission, PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { assetFiltersSchema, assetPageSchema, type AssetPageResult } from "../validations/asset-page.schemas";

export function isAssetAdmin({ access, permissions }: AuthContext) {
  return access.role === "ADMIN" && access.scope === "CHURCH" && access.status === "ACTIVE"
    && hasPermission(permissions, PERMISSIONS.assetsView);
}

export async function requireAssetAccess() {
  const context = await requireAccessContext(PERMISSIONS.assetsView);
  if (!isAssetAdmin(context)) {
    redirect("/acesso-negado");
  }
  return context;
}

export async function readAssetPage(input: unknown): Promise<AssetPageResult> {
  return loadAssetPage(await requireAssetAccess(), input);
}

export async function loadAssetPage({ church, access, permissions }: AuthContext, input: unknown): Promise<AssetPageResult> {
  const parsed = assetFiltersSchema.safeParse(input);
  if (!parsed.success) return { status: "error" };
  const { search, category, page } = parsed.data;
  const client = await getRenderClient();
  try {
    const { data, error } = await measureServerOperation("assets.page", () =>
      client.rpc("get_church_asset_page", {
        p_church_id: church.id,
        p_search: search,
        ...(category && { p_category: category }),
        p_page: page,
      }), { route: "/patrimonio", supabaseCalls: 1 });
    if (error) return { status: "error" };
    if (data === null) return { status: "configuration" };
    const result = assetPageSchema.safeParse(data);
    if (!result.success) return { status: "error" };
    const { headquartersId, ...pageData } = result.data;
    return {
      status: "success", data: pageData, canManage: hasPermission(permissions, PERMISSIONS.assetsManage),
      canExport: hasPermission(permissions, PERMISSIONS.assetsReportsExport),
      scope: { accessId: access.id, headquartersId },
    };
  } catch {
    return { status: "error" };
  }
}
