import "server-only";
import { FINANCE_PERMISSIONS } from "../constants/finance-permissions";
import type { FinanceContext } from "../types/finance.types";
import { getFinanceReceipt, recordPrintRequest } from "./finance-receipt.service";
import { toThermalReceipt } from "./finance-thermal-receipt";
import { renderFinanceThermalHtml } from "./finance-thermal-receipt-html";
import { createFinanceThermalPdf } from "./finance-thermal-receipt-pdf.service";

type PreparedReceipt = { format: "html"; html: string } | { format: "pdf"; bytes: Uint8Array };

export async function prepareFinanceReceiptPrint(
  context: FinanceContext,
  receiptId: string,
  format: PreparedReceipt["format"],
  signal: AbortSignal,
): Promise<PreparedReceipt> {
  if (!context.capabilities.view || context.auth.access.role === "VIEWER" ||
      !context.auth.permissions.includes(FINANCE_PERMISSIONS.view)) throw new Error("FORBIDDEN");

  signal.throwIfAborted();
  const snapshot = await getFinanceReceipt(context, receiptId);
  const receipt = toThermalReceipt(snapshot);
  const document: PreparedReceipt = format === "pdf"
    ? { format, bytes: await createFinanceThermalPdf(receipt) }
    : { format, html: renderFinanceThermalHtml(receipt) };

  // This records a request, not a successful print at the device.
  signal.throwIfAborted();
  await recordPrintRequest(context, receiptId, snapshot.status);
  return document;
}
