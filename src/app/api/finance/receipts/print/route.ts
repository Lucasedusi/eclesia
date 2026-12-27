import { z } from "zod";
import { documentStream } from "@/lib/document-stream";
import { PublicRequestBodyError, readBoundedBody } from "@/lib/request-body";
import { resolveAccessContext } from "@/modules/auth/services/access-context.service";
import { FINANCE_PERMISSIONS } from "@/modules/finance/constants/finance-permissions";
import { financeContextForAccess } from "@/modules/finance/services/finance-access.service";
import { prepareFinanceReceiptPrint } from "@/modules/finance/services/finance-receipt-print.service";
import { receiptPolicy } from "@/modules/finance/services/finance-thermal-receipt-html";

const schema = z.strictObject({
  congregationId: z.uuid(),
  receiptId: z.uuid(),
  format: z.enum(["html", "pdf", "escpos"]),
  checkGlyphs: z.literal(true).optional(),
}).refine(({ format, checkGlyphs }) => format === "pdf" || checkGlyphs === undefined);
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};
function failure(status: number, code: string, message: string) {
  return Response.json({ code, message }, { headers, status });
}
const denied = () => failure(403, "FORBIDDEN", "Seu acesso não permite imprimir este comprovante.");

export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const expected = `${url.protocol}//${request.headers.get("host") || url.host}`;
    if (request.headers.get("origin") !== expected || request.headers.get("sec-fetch-site") === "cross-site")
      return denied();
    if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
      return failure(415, "INVALID_INPUT", "Formato inválido.");

    const access = await resolveAccessContext();
    if (access.status === "anonymous") return failure(401, "UNAUTHORIZED", "Entre novamente para imprimir.");
    if (access.status !== "ready" || access.context.access.role === "VIEWER") return denied();

    const body = await readBoundedBody(request, 4096);
    let input: unknown;
    try {
      input = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
    } catch {
      return failure(400, "INVALID_INPUT", "Solicitação inválida.");
    }
    const parsed = schema.safeParse(input);
    if (!parsed.success) return failure(400, "INVALID_INPUT", "Solicitação inválida.");
    const { congregationId, receiptId, format, checkGlyphs } = parsed.data;
    const context = await financeContextForAccess(access.context, {
      congregationId, permission: FINANCE_PERMISSIONS.view,
    });
    const result = await prepareFinanceReceiptPrint(context, receiptId, format, request.signal, checkGlyphs);
    if (result.format === "html")
      return new Response(result.html, {
        headers: { ...headers, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": receiptPolicy + "; frame-ancestors 'self'" },
      });
    if (result.format === "escpos")
      return new Response(documentStream(result.bytes, request.signal), {
        headers: {
          ...headers, "Content-Type": "application/octet-stream",
          "Content-Disposition": 'attachment; filename="comprovante.escpos"',
          "X-Receipt-Bytes": String(result.bytes.byteLength),
        },
      });
    return new Response(documentStream(result.bytes, request.signal), {
      headers: {
        ...headers, "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="comprovante.pdf"',
      },
    });
  } catch (error) {
    if (error instanceof PublicRequestBodyError) return failure(error.status, "INVALID_INPUT", error.message);
    if (error instanceof Error) {
      if (error.message === "FORBIDDEN") return denied();
      if (error.message === "RECEIPT_STATUS_CHANGED")
        return failure(409, error.message, "A situação do comprovante mudou. Atualize a página antes de imprimir.");
      if (error.message === "LEGACY_DATA_REQUIRES_REVIEW")
        return failure(422, error.message, "Este comprovante precisa de conferência pelo administrador.");
      if (error.message === "THERMAL_PDF_TOO_LONG")
        return failure(422, error.message, "Comprovante longo demais para PDF. Use a impressão pelo navegador.");
      if (error.message === "THERMAL_ESCPOS_UNSUPPORTED_TEXT")
        return failure(422, error.message, "Alguns caracteres precisam do PDF para serem impressos.");
      if (error.message === "THERMAL_PDF_UNSUPPORTED_TEXT")
        return failure(422, error.message, "Não é possível reproduzir todos os caracteres. Confira o comprovante no desktop antes de imprimir.");
    }
    return failure(500, "UNAVAILABLE", "Não foi possível preparar o comprovante.");
  }
}
