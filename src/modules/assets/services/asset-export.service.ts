import "server-only";

import { getRenderClient } from "@/lib/supabase/render-client";
import { PERMISSIONS, hasPermission } from "@/modules/auth/constants/permissions";
import { resolveAccessContext } from "@/modules/auth/services/access-context.service";
import { loadOrganizationReportChurch } from "@/modules/organization/services/organization-report-data.service";
import type { ReportChurchIdentity } from "@/modules/organization/types/region-report.types";
import { ASSET_CATEGORIES } from "../constants/assets";
import { assetReportSchema, type AssetReportData, type AssetReportOptions } from "../validations/asset-page.schemas";
import { formatAssetNumber } from "../utils/asset-format";
import type { AssetScope } from "../validations/asset.schemas";
import { isAssetAdmin } from "./asset-page.service";
import { loadAssetRecord } from "./asset.service";

type ExportResult =
  | { status: 200; bytes: Uint8Array; filename: string }
  | { status: 401 | 403 | 404 | 409; message: string };

const stale = { status: 409, message: "O bem ou seu acesso mudou. Recarregue a ficha antes de gerar o PDF." } as const;

async function resolveExport(scope: AssetScope) {
  const session = await resolveAccessContext();
  if (session.status === "anonymous") return { status: 401, message: "Entre novamente para gerar o arquivo." } as const;
  if (session.status !== "ready" || !isAssetAdmin(session.context) || session.context.access.id !== scope.accessId
    || !hasPermission(session.context.permissions, PERMISSIONS.assetsReportsExport)) {
    return { status: 403, message: "Confira seu acesso à Catedral e recarregue a página." } as const;
  }

  return { status: 200, context: session.context, client: await getRenderClient() } as const;
}

export async function exportAssetPdf(scope: AssetScope, target: { id: string; revision: number }): Promise<ExportResult> {
  const access = await resolveExport(scope);
  if (access.status !== 200) return access;
  const { context, client } = access;
  const churchId = context.church.id;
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

export type AssetReport = Omit<AssetReportData, "version"> & {
  category: string;
  church: ReportChurchIdentity;
  issuedAt: string;
};

export async function exportAssetReport(scope: AssetScope, options: AssetReportOptions) {
  const access = await resolveExport(scope);
  if (access.status !== 200) return access;
  const { context, client } = access;
  const args = {
    p_church_id: context.church.id, p_headquarters_id: scope.headquartersId, p_category: options.category,
  };
  const { data, error } = await client.rpc("get_church_asset_category_report", args);
  if (error) throw new Error("ASSET_CATEGORY_LOAD_FAILED");
  if (!data) return { status: 403, message: "Confira seu acesso à Catedral e recarregue a página." } as const;
  if (typeof data === "object" && "tooLarge" in data && data.tooLarge === true) {
    return { status: 413, message: "A categoria ultrapassa o limite de 10.000 cadastros por relatório." } as const;
  }
  const { version, ...values } = assetReportSchema.parse(data);
  if (!values.items.length) return { status: 404, message: "Nenhum bem cadastrado nesta categoria." } as const;
  if (!version) throw new Error("ASSET_CATEGORY_VERSION_MISSING");
  const { format } = options;
  const [church, render] = await Promise.all([
    loadOrganizationReportChurch(client, context, format),
    format === "pdf"
      ? import("./asset-category-pdf.service").then(module => module.createAssetCategoryPdf)
      : import("./asset-category-workbook.service").then(module => module.createAssetCategoryWorkbook),
  ]);
  const category = ASSET_CATEGORIES[options.category];
  const bytes = await render({ ...values, church, category, issuedAt: new Date().toISOString() });
  const audit = await client.rpc("record_church_asset_category_export", {
    ...args, p_format: format, p_version: version,
  });
  if (audit.error) throw new Error("ASSET_CATEGORY_AUDIT_FAILED");
  if (audit.data !== true) {
    return { status: 409, message: "Os bens ou seu acesso mudaram durante a emissão. Gere o relatório novamente." } as const;
  }
  const label = category.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return { status: 200, bytes, filename: `patrimonio-${label}.${format}` } as const;
}
