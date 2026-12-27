import "server-only";
import { FINANCE_PERMISSIONS } from "../constants/finance-permissions";
import type { FinanceContext } from "../types/finance.types";
import { getFinanceReceipt, recordPrintRequest } from "./finance-receipt.service";
import { toThermalReceipt } from "./finance-thermal-receipt";
import { renderFinanceThermalHtml } from "./finance-thermal-receipt-html";
import { createFinanceThermalPdf } from "./finance-thermal-receipt-pdf.service";
import { createFinanceThermalEscpos } from "./finance-thermal-receipt-escpos.service";

type PreparedReceipt = { format: "html"; html: string } | { format: "pdf" | "escpos"; bytes: Uint8Array };

export async function prepareFinanceReceiptPrint(
  context: FinanceContext,
  receiptId: string,
  format: PreparedReceipt["format"],
  signal: AbortSignal,
  checkGlyphs?: true,
): Promise<PreparedReceipt> {
  if (!context.capabilities.view || context.auth.access.role === "VIEWER" ||
      !context.auth.permissions.includes(FINANCE_PERMISSIONS.view)) throw new Error("FORBIDDEN");

  signal.throwIfAborted();
  const snapshot = await getFinanceReceipt(context, receiptId);
  const receipt = toThermalReceipt(snapshot);
  let document: PreparedReceipt;
  switch (format) {
    case "html": document = { format, html: renderFinanceThermalHtml(receipt) }; break;
    case "pdf": document = { format, bytes: await createFinanceThermalPdf(receipt, checkGlyphs) }; break;
    case "escpos": document = { format, bytes: await createFinanceThermalEscpos(receipt) }; break;
  }

  // This records a request, not a successful print at the device.
  signal.throwIfAborted();
  const verifyAfterAudit = format === "escpos" || checkGlyphs === true;
  await recordPrintRequest(context, receiptId, snapshot.status, verifyAfterAudit);
  return document;
}
