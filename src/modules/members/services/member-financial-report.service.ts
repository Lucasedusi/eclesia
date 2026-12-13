import "server-only";
import { createClient } from "@/lib/supabase/server";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { measureServerOperation } from "@/lib/performance/server-performance";
import { loadMemberExportChurch } from "./member-export-church.service";
import { memberFinanceExportSchema } from "../validations/member-finance.schemas";
import {
  MemberFinanceError,
  type MemberFinancialDocument,
} from "../types/member-finance.types";
import { loadMemberFinancialData } from "./member-financial-data.service";
import {
  createMemberFinancialPdf,
  createMemberFinancialWorkbook,
} from "./member-financial-documents.service";
export async function generateMemberFinancialDownload(
  context: AuthContext,
  input: unknown,
  signal?: AbortSignal,
) {
  if (
    ![
      PERMISSIONS.membersExport,
      PERMISSIONS.membersViewFull,
      PERMISSIONS.membersViewBasic,
      PERMISSIONS.financeView,
    ].every((p) => context.permissions.includes(p))
  )
    throw new MemberFinanceError("FORBIDDEN");
  const options = memberFinanceExportSchema.parse(input);
  const route = "/api/members/finance/reports";
  signal?.throwIfAborted();
  const c = await createClient();
  // The church header is independent of the member. Authorization for the
  // member, selected filters and financial units stays in the data service.
  const [data, church] = await Promise.all([
    measureServerOperation("members.finance.data", () =>
      loadMemberFinancialData(context, options.memberId, options.filters),
    { route, supabaseCalls: null }),
    loadMemberExportChurch(c, context, options.format, "finance"),
  ]);
  signal?.throwIfAborted();
  const document: MemberFinancialDocument = {
    ...data,
    issuedAt: new Date().toISOString(),
    church,
  };
  const body = await measureServerOperation(
    `members.finance.render.${options.format}`,
    () => options.format === "pdf"
      ? createMemberFinancialPdf(document, context.church.id)
      : createMemberFinancialWorkbook(document),
    { route, rows: data.items.length },
  );
  signal?.throwIfAborted();
  const audit = await c.rpc("log_audit", {
    p_church_id: context.church.id,
    p_module: "members",
    p_action: "EXPORT_MEMBER_FINANCE",
    p_entity_type: "member",
    p_entity_id: options.memberId,
    p_description: "Exportação do relatório financeiro individual.",
    p_metadata: {
      format: options.format,
      count: data.items.length,
      filtered: !!(
        options.filters.dateFrom ||
        options.filters.dateTo ||
        options.filters.categoryId
      ),
    },
    p_severity: "INFO",
  });
  if (audit.error) throw new MemberFinanceError("AUDIT_FAILED");
  return {
    body,
    fileName: `financeiro-membro.${options.format}`,
    contentType:
      options.format === "pdf"
        ? "application/pdf"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
}
