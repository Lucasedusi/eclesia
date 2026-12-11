import "server-only";

import type { createClient } from "@/lib/supabase/server";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { formatBrazilPhone, formatCnpj } from "@/utils/input-masks";
import { CongregationReportError } from "../types/congregation-report.types";
import { RegionReportError, type ReportChurchIdentity } from "../types/region-report.types";
import { loadOrganizationReportLogo } from "./organization-report-logo.service";

const PAGE_SIZE = 1000;
const LIMIT = 10_000;
type Row = Record<string, unknown> & { id: string };

export async function loadOrganizationReportRows(
  report: "region" | "congregation",
  load: (start: number, end: number) => PromiseLike<{ data: unknown; count: number | null; error: unknown }>,
): Promise<Row[]> {
  const rows: Row[] = [];
  const seen = new Set<string>();
  let total: number | undefined;
  function failure(code: "LOAD_FAILED" | "TOO_LARGE") {
    return report === "region"
      ? new RegionReportError(`REGION_REPORT_${code}`)
      : new CongregationReportError(`CONGREGATION_REPORT_${code}`);
  }
  do {
    const { data, count, error } = await load(rows.length, rows.length + PAGE_SIZE - 1);
    if (error || !Array.isArray(data) || count === null) throw failure("LOAD_FAILED");
    if (count > LIMIT) throw failure("TOO_LARGE");
    total ??= count;
    if (count !== total || (!data.length && rows.length < total) || rows.length + data.length > total) {
      throw failure("LOAD_FAILED");
    }
    for (const row of data as Row[]) {
      if (!row.id || seen.has(row.id)) throw failure("LOAD_FAILED");
      seen.add(row.id);
      rows.push(row);
    }
  } while (rows.length < total);
  return rows;
}

export async function loadOrganizationReportChurch(
  client: Awaited<ReturnType<typeof createClient>>, context: AuthContext, format: "pdf" | "xlsx",
): Promise<ReportChurchIdentity> {
  const churchId = context.church.id;
  const fields = "name, address, number, district, city, state, phone, document, senior_pastor_name, senior_pastor_spouse_name";
  const churches = client.from("churches");
  const preferences = client.from("app_settings");
  const [churchResult, settingsResult] = await Promise.all([
    (format === "pdf" ? churches.select(`${fields}, logo_url`) : churches.select(fields))
      .eq("id", churchId).is("deleted_at", null).maybeSingle(),
    (format === "pdf" ? preferences.select("display_church_name, logo_url") : preferences.select("display_church_name"))
      .eq("church_id", churchId).is("deleted_at", null).maybeSingle(),
  ]);
  const { data: church } = churchResult;
  const { data: settings } = settingsResult;
  if (churchResult.error || !church || settingsResult.error) throw new Error("ORGANIZATION_REPORT_HEADER_FAILED");
  const source = (settings && "logo_url" in settings && typeof settings.logo_url === "string" && settings.logo_url)
    || ("logo_url" in church && typeof church.logo_url === "string" && church.logo_url) || context.church.logoUrl;
  return {
    name: settings?.display_church_name?.trim() || church.name || context.church.name,
    pastorNames: [church.senior_pastor_name, church.senior_pastor_spouse_name].map(name => name?.trim() || "").filter(Boolean),
    address: [church.address, church.number, church.district, church.city, church.state].filter(Boolean).join(", "),
    phone: formatBrazilPhone(church.phone ?? ""),
    document: formatCnpj(church.document ?? ""),
    ...(format === "pdf" ? await loadOrganizationReportLogo(source, churchId, client, format) : { logoDataUri: null }),
  };
}
