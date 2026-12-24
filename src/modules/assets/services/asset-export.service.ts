import "server-only";

import { getRenderClient } from "@/lib/supabase/render-client";
import { PERMISSIONS, hasPermission } from "@/modules/auth/constants/permissions";
import { resolveAccessContext } from "@/modules/auth/services/access-context.service";
import { loadOrganizationReportChurch } from "@/modules/organization/services/organization-report-data.service";
import { formatAssetNumber } from "../utils/asset-format";
import type { AssetScope } from "../validations/asset.schemas";
import { isAssetAdmin } from "./asset-page.service";
import { loadAssetRecord } from "./asset.service";

type ExportResult =
  | { status: 200; bytes: Uint8Array; filename: string }
  | { status: 401 | 403 | 404 | 409; message: string };

const stale = { status: 409, message: "O bem ou seu acesso mudou. Recarregue a ficha antes de gerar o PDF." } as const;

export async function exportAssetPdf(scope: AssetScope, target: { id: string; revision: number }): Promise<ExportResult> {
  const session = await resolveAccessContext();
  if (session.status === "anonymous") return { status: 401, message: "Entre novamente para gerar o PDF." };
  if (session.status !== "ready" || !isAssetAdmin(session.context) || session.context.access.id !== scope.accessId
    || !hasPermission(session.context.permissions, PERMISSIONS.assetsReportsExport)) {
    return { status: 403, message: "Confira seu acesso à Catedral e recarregue a página." };
  }

  const context = session.context;
  const churchId = context.church.id;
  const client = await getRenderClient();
  const record = await loadAssetRecord(client, churchId, scope.headquartersId, target.id);
  if (!record) return { status: 404, message: "Bem indisponível para emissão." };
  if (record.revision !== target.revision) return stale;

  // RLS validates the active headquarters on the asset itself, independently of organization.view.
  const [church, unit, { createAssetPdf }] = await Promise.all([
    loadOrganizationReportChurch(client, context, "pdf"),
    hasPermission(context.permissions, PERMISSIONS.organizationView)
      ? client.from("congregations").select("name").eq("church_id", churchId).eq("id", scope.headquartersId)
          .eq("is_headquarters", true).eq("status", "ACTIVE").is("deleted_at", null).maybeSingle()
      : null,
    import("./asset-pdf.service"),
  ]);
  if (unit?.error) throw new Error("ASSET_HEADER_FAILED");
  const bytes = await createAssetPdf({
    record, church, headquarters: unit?.data?.name || "Catedral", issuedAt: new Date().toISOString(),
  });

  // The RPC locks and rechecks the authorized version after rendering. Fail closed on any audit failure.
  const audit = await client.rpc("record_church_asset_export", {
    p_church_id: churchId, p_id: record.id, p_revision: record.revision,
  });
  if (audit.error) throw new Error("ASSET_AUDIT_FAILED");
  if (audit.data !== true) return stale;
  return { status: 200, bytes, filename: "patrimonio-" + formatAssetNumber(record.assetNumber) + ".pdf" };
}
