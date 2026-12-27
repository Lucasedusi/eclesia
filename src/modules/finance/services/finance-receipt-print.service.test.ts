import { afterEach, expect, it, vi } from "vitest";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { FinanceContext } from "../types/finance.types";
import { prepareFinanceReceiptPrint } from "./finance-receipt-print.service";

vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({ read: vi.fn(), audit: vi.fn() }));
vi.mock("./finance-receipt.service", () => ({ getFinanceReceipt: mock.read, recordPrintRequest: mock.audit }));

const context = {
  auth: { permissions: [PERMISSIONS.financeView], access: { role: "TREASURER" } },
  capabilities: { view: true }, churchId: "church", congregationId: "unit",
} as FinanceContext;
const receipt = {
  id: "receipt", direction: "INCOME", status: "ISSUED", congregationName: "Centro",
  personName: null, date: "2026-11-01", registeredAt: "2026-11-02T12:00:00Z",
  paymentMethodName: "Dinheiro", churchName: "Igreja", totalCents: 1234,
  items: [{ categoryName: "Oferta", departmentName: "Caixa", amountCents: 1234, classificationName: null }],
};
const signal = new AbortController().signal;
afterEach(() => vi.resetAllMocks());

it.each(["html", "pdf", "escpos"] as const)("audits the requested %s version once before returning", async format => {
  mock.read.mockResolvedValue(receipt);
  const result = await prepareFinanceReceiptPrint(context, "receipt", format, signal);
  expect(result.format).toBe(format);
  expect(mock.read).toHaveBeenCalledWith(context, "receipt");
  expect(mock.audit).toHaveBeenCalledExactlyOnceWith(context, "receipt", "ISSUED", format === "escpos");
  expect(mock.read).toHaveBeenCalledBefore(mock.audit);
  if (result.format === "html") expect(result.html).toContain("Oferta");
  else if (result.format === "escpos") expect([...result.bytes.slice(0, 2)]).toEqual([27, 64]);
  else expect(new TextDecoder().decode(result.bytes.slice(0, 5))).toBe("%PDF-");
});
it("requests a post-audit status check for the iPhone PDF too", async () => {
  mock.read.mockResolvedValue(receipt);
  await prepareFinanceReceiptPrint(context, "receipt", "pdf", signal, true);
  expect(mock.audit).toHaveBeenCalledExactlyOnceWith(context, "receipt", "ISSUED", true);
});
it("withholds the binary on conflict, audit failure or cancellation", async () => {
  mock.read.mockResolvedValue(receipt);
  await expect(prepareFinanceReceiptPrint(context, "receipt", "escpos", AbortSignal.abort())).rejects.toThrow();
  expect(mock.audit).not.toHaveBeenCalled();
  for (const reason of ["RECEIPT_STATUS_CHANGED", "FORBIDDEN", "UNAVAILABLE"]) {
    mock.audit.mockRejectedValueOnce(new Error(reason));
    await expect(prepareFinanceReceiptPrint(context, "receipt", "escpos", signal)).rejects.toThrow(reason);
  }
});
it("does not count unrepresentable text in either iPhone format", async () => {
  mock.read.mockResolvedValue({ ...receipt, personName: "Pessoa 🚀" });
  await expect(prepareFinanceReceiptPrint(context, "receipt", "escpos", signal)).rejects.toThrow("THERMAL_ESCPOS_UNSUPPORTED_TEXT");
  await expect(prepareFinanceReceiptPrint(context, "receipt", "pdf", signal, true)).rejects.toThrow("THERMAL_PDF_UNSUPPORTED_TEXT");
  expect(mock.audit).not.toHaveBeenCalled();
});
it("blocks viewers and missing permissions before reading", async () => {
  for (const patch of [{ auth: { ...context.auth, access: { role: "VIEWER" } } }, { capabilities: { view: false } }, { auth: { ...context.auth, permissions: [] } }]) {
    await expect(prepareFinanceReceiptPrint({ ...context, ...patch } as FinanceContext, "receipt", "html", signal)).rejects.toThrow("FORBIDDEN");
  }
  expect(mock.read).not.toHaveBeenCalled();
  expect(mock.audit).not.toHaveBeenCalled();
});
it("never counts invalid, inaccessible or aborted preparations", async () => {
  mock.read.mockRejectedValueOnce(new Error("FORBIDDEN")).mockResolvedValueOnce({ ...receipt, items: [] }).mockResolvedValue(receipt);
  for (const reason of ["FORBIDDEN", "LEGACY_DATA_REQUIRES_REVIEW"])
    await expect(prepareFinanceReceiptPrint(context, "receipt", "pdf", signal)).rejects.toThrow(reason);
  await expect(prepareFinanceReceiptPrint(context, "receipt", "html", AbortSignal.abort())).rejects.toThrow();
  expect(mock.audit).not.toHaveBeenCalled();
});
it("withholds rendered data if the database rejects auditing", async () => {
  mock.read.mockResolvedValue(receipt);
  mock.audit.mockRejectedValue(new Error("FORBIDDEN"));
  await expect(prepareFinanceReceiptPrint(context, "receipt", "html", signal)).rejects.toThrow("FORBIDDEN");
});
