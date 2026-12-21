import { documentStream } from "@/lib/document-stream";
import { MAX_DAILY_BODY, reportBodyLimit, statementReportFilename } from "@/modules/finance/utils/finance-report-transport";
import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveAccessContext } from "@/modules/auth/services/access-context.service";
import { measureServerOperation } from "@/lib/performance/server-performance";
import { financeContextForAccess } from "@/modules/finance/services/finance-access.service";
import { FINANCE_PERMISSIONS } from "@/modules/finance/constants/finance-permissions";
import { getFinanceReport } from "@/modules/finance/services/finance-report.service";
import { createFinanceReportPdf } from "@/modules/finance/services/finance-report-pdf.service";
import { financeReportOptionsSchema } from "@/modules/finance/validations/finance-report.schemas";
import { FinanceReportError } from "@/modules/finance/types/finance-report.types";
import { financeInformativeReportOptionsSchema } from "@/modules/finance/validations/finance-informative-report.schemas";
import { getFinanceInformativeReport } from "@/modules/finance/services/finance-informative-report.service";
import {
  rankingOptionsSchema,
  deliveryOptionsSchema,
} from "@/modules/finance/validations/finance-administrative.schemas";
import {
  getFinanceRankingReport,
  getFinanceDeliveryReport,
} from "@/modules/finance/services/finance-administrative.service";
import { canViewInformativeReport } from "@/modules/finance/utils/finance-report-access";
import {
  PublicRequestBodyError,
  readBoundedBody,
} from "@/lib/request-body";
import { categoryReportOptionsSchema } from "@/modules/finance/validations/finance-category-report.schemas";
import { getFinanceCategoryReport } from "@/modules/finance/services/finance-category-report.service";
import {
  dailyReportOptions,
  dailyReportFilename,
} from "@/modules/finance/validations/finance-daily-report.schemas";
import { getDailyCashFlowReport } from "@/modules/finance/services/finance-daily-report.service";
import { getFinanceStatementReport } from "@/modules/finance/services/finance-statement.service";
import { statementReportOptions } from "@/modules/finance/validations/finance-statement.schemas";
const schema = z.union([
  dailyReportOptions,
  statementReportOptions,
  categoryReportOptionsSchema.safeExtend({ congregationId: z.uuid() }),
  rankingOptionsSchema.safeExtend({ congregationId: z.uuid().optional() }),
  deliveryOptionsSchema.extend({ congregationId: z.uuid().optional() }),
  financeReportOptionsSchema.extend({ congregationId: z.uuid() }),
  financeInformativeReportOptionsSchema.safeExtend({
    congregationId: z.uuid(),
  }),
]);
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const failure = (message: string, status: number) =>
  NextResponse.json({ message }, { status, headers });
export async function POST(request: Request) {
  let daily = false;
  try {
    const access = await resolveAccessContext();
    if (access.status !== "ready")
      return failure(
        "Entre novamente para gerar o relatório.",
        access.status === "anonymous" ? 401 : 403,
      );
    if (!access.context.permissions.includes(FINANCE_PERMISSIONS.view))
      return failure(
        "Seu acesso não permite consultar relatórios financeiros.",
        403,
      );
    const origin = request.headers.get("origin");
    const requestUrl = new URL(request.url);
    const expectedOrigin = `${requestUrl.protocol}//${request.headers.get("host") || requestUrl.host}`;
    if (
      (origin && origin !== expectedOrigin) ||
      request.headers.get("sec-fetch-site") === "cross-site"
    )
      return failure("Origem da solicitação inválida.", 403);
    const body = await readBoundedBody(request, MAX_DAILY_BODY);
    let input: unknown;
    try {
      input = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
    } catch {
      return failure("Solicitação inválida.", 400);
    }
    if (body.byteLength > reportBodyLimit(input))
      return failure("Solicitação muito grande.", 413);
    const parsed = schema.safeParse(input);
    if (!parsed.success)
      return failure(
        "Confira o tipo, período, categorias e caixa selecionados.",
        400,
      );
    const { congregationId, ...options } = {
      congregationId: undefined,
      ...parsed.data,
    };
    daily = options.type === "DAILY";
    const context = await financeContextForAccess(access.context, {
      congregationId,
      permission: FINANCE_PERMISSIONS.view,
    });
    if (
      ["DAILY", "INFORMATIVE", "RANKING", "DELIVERIES"].includes(
        options.type,
      ) &&
      !canViewInformativeReport(context)
    )
      return failure(
        "Seu acesso não permite consultar este relatório.",
        403,
      );
    const report =
      options.type === "DAILY"
        ? await getDailyCashFlowReport(context, options)
        : options.type === "CATEGORY"
          ? await getFinanceCategoryReport(context, options)
          : options.type === "RANKING"
            ? await getFinanceRankingReport(context, options)
            : options.type === "DELIVERIES"
              ? await getFinanceDeliveryReport(context, options)
              : options.type === "INFORMATIVE"
                ? await getFinanceInformativeReport(context, options)
                : options.type === "STATEMENT"
                  ? await getFinanceStatementReport(context, options.versionId)
                  : await getFinanceReport(context, options);
    request.signal.throwIfAborted();
    const bytes = await measureServerOperation(
      "finance.report.render.pdf",
      () => createFinanceReportPdf(report),
      { route: "/api/finance/reports/pdf", observeRuntime: true, supabaseCalls: 0 },
    );
    const file = options.type === "STATEMENT" ? report : options;
    const name =
      file.type === "DAILY"
        ? dailyReportFilename(file.date, file.presentation)
        : file.type === "CATEGORY"
          ? `relatorio-categorias-${file.dateFrom}-a-${file.dateTo}.pdf`
          : file.type === "RANKING"
            ? `ranking-congregacoes-${file.startMonth}-a-${file.endMonth}.pdf`
            : file.type === "DELIVERIES"
              ? `entrega-relatorios-${file.month}-${file.filter.toLowerCase()}.pdf`
              : file.type === "INFORMATIVE"
                ? `relatorio-informativo-${file.startMonth}-a-${file.endMonth}.pdf`
                : file.type === "STATEMENT"
                  ? statementReportFilename(file.month, file.revision)
                  : `relatorio-${file.type === "ANALYTIC" ? "analitico" : "sintetico"}-${file.month}.pdf`;
    return new NextResponse(documentStream(bytes, request.signal), {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${name}"`,
      },
    });
  } catch (error) {
    if (error instanceof PublicRequestBodyError)
      return failure(error.message, error.status);
    if (error instanceof Error && error.message === "FORBIDDEN")
      return failure("Congregação ou caixa fora do seu acesso.", 403);
    if (error instanceof FinanceReportError) {
      if (error.code === "INVALID_INPUT")
        return failure("Confira as datas e as categorias selecionadas.", 400);
      if (error.code === "REPORT_TOO_LARGE")
        return failure(
          "Este relatório excede o limite de geração. Reduza o período, selecione um caixa ou use uma apresentação resumida.",
          422,
        );
      if (error.code === "REPORT_CONFIGURATION_REQUIRED")
        return failure(
          daily
            ? "Confira se há uma única Catedral ativa cadastrada para emitir o fluxo diário."
            : "Configure o uso das categorias de Repasse e Prebenda selecionadas nos informativos e confira o cadastro da Catedral antes de emitir o relatório.",
          422,
        );
      if (error.code === "REPORT_RECONCILIATION_REQUIRED")
        return failure(
          "Há divergência entre lançamentos e movimentos de saldo. Solicite a conferência ao administrador antes de emitir o relatório.",
          422,
        );
    }
    return failure(
      "Não foi possível gerar o relatório agora. Tente novamente.",
      500,
    );
  }
}
