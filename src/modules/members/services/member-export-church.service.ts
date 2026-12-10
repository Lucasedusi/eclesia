import "server-only";

import { measureServerOperation } from "@/lib/performance/server-performance";
import type { Tables } from "@/lib/supabase/database.types";
import type { createClient } from "@/lib/supabase/server";
import { loadChurchLogoDataUri } from "@/modules/auth/services/church-logo.service";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { loadOrganizationReportLogo } from "@/modules/organization/services/organization-report-logo.service";
import { formatBrazilPhone, formatCnpj } from "@/utils/input-masks";
import type { MemberReportDocument } from "../types/member-report.types";

export const REPORT_ROUTE = "/api/members/reports";
export const SHEET_ROUTE = "/api/members/[memberId]/sheet/pdf";

type ChurchHeader = Pick<Tables<"churches">, "name" | "senior_pastor_name" | "senior_pastor_spouse_name">
  & Partial<Pick<Tables<"churches">, "logo_url" | "address" | "number" | "district" | "city" | "state" | "phone" | "document">>;
type HeaderSettings = Pick<Tables<"app_settings">, "display_church_name"> & { logo_url?: string | null };

export async function loadMemberExportChurch(
  client: Awaited<ReturnType<typeof createClient>>,
  context: AuthContext,
  format: "sheet" | "pdf" | "xlsx" | "birthdays",
): Promise<MemberReportDocument["church"]> {
  const churchId = context.church.id;
  const route = format === "sheet" ? SHEET_ROUTE : REPORT_ROUTE;
  const label = format === "sheet" ? "members.sheet" : "members.report";
  const fields = ["name", "senior_pastor_name", "senior_pastor_spouse_name"];
  if (format !== "xlsx") fields.push("logo_url");
  if (format === "sheet") fields.push("address", "number", "district", "city", "state", "phone", "document");

  const churchQuery = client.from("churches").select<string, ChurchHeader>(fields.join(", "))
    .eq("id", churchId).is("deleted_at", null).maybeSingle();
  // Resolve the PostgREST thenable once, even though the header and logo both use it.
  const settingsRequest = client.from("app_settings")
    .select<string, HeaderSettings>(format === "xlsx" ? "display_church_name" : "display_church_name,logo_url")
    .eq("church_id", churchId).is("deleted_at", null).maybeSingle()
    .then(({ data, error }) => {
      if (error) throw new Error("MEMBER_HEADER_LOAD_FAILED");
      return data;
    });
  async function readHeader() {
    const [church, settings] = await Promise.all([churchQuery, settingsRequest]);
    if (church.error || !church.data) throw new Error("MEMBER_HEADER_LOAD_FAILED");
    return { church: church.data, settings };
  }

  const header = format === "birthdays"
    ? readHeader()
    : measureServerOperation(`${label}.header`, readHeader, { route, supabaseCalls: 2 });

  async function readLogo() {
    if (format === "xlsx") return { logoDataUri: null };
    if (format === "birthdays") {
      const { settings, church } = await header;
      const source = settings?.logo_url || church.logo_url || context.church.logoUrl;
      return { logoDataUri: await loadChurchLogoDataUri(source, churchId, client) };
    }
    // A configured logo takes precedence. Only its fallback depends on the church query.
    const settings = await settingsRequest;
    const source = settings?.logo_url || (await header).church.logo_url || context.church.logoUrl;
    return measureServerOperation(`${label}.logo`,
      () => loadOrganizationReportLogo(source, churchId, client, "pdf"), { route, supabaseCalls: null });
  }
  const [{ church, settings }, logo] = await Promise.all([header, readLogo()]);
  const identity = {
    name: settings?.display_church_name?.trim() || church.name || context.church.name,
    pastorNames: [church.senior_pastor_name, church.senior_pastor_spouse_name].map((name) => name?.trim() || "").filter(Boolean),
    address: [church.address, church.number, church.district, church.city, church.state].filter(Boolean).join(", "),
    phone: formatBrazilPhone(church.phone ?? ""),
    document: formatCnpj(church.document ?? ""),
  };
  return { ...identity, ...logo };
}
