import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";

vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({ access: vi.fn(), context: vi.fn(), prepare: vi.fn() }));
vi.mock("@/modules/auth/services/access-context.service", () => ({ resolveAccessContext: m.access }));
vi.mock("@/modules/finance/services/finance-access.service", () => ({ financeContextForAccess: m.context }));
vi.mock("@/modules/finance/services/finance-receipt-print.service", () => ({ prepareFinanceReceiptPrint: m.prepare }));

const origin = "https://eklesias.test";
const data = { congregationId: "30000000-0000-4000-8000-000000000001", receiptId: "50000000-0000-4000-8000-000000000001", format: "html" };
const auth = { access: { role: "ADMIN" }, permissions: [PERMISSIONS.financeView] };
const context = { congregationId: data.congregationId, auth, capabilities: { view: true } };
function send(body: unknown = data, headers: Record<string, string> = {}) {
  return POST(new Request(origin + "/api/finance/receipts/print", {
    method: "POST", body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { origin, "content-type": "application/json", ...headers },
  }));
}
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({ status: "ready", context: auth });
  m.context.mockResolvedValue(context);
  m.prepare.mockResolvedValue({ format: "html", html: "<article>test</article>" });
});

it("resolves ownership on the server and sends private HTML or PDF", async () => {
  const response = await send();
  expect(m.context).toHaveBeenCalledWith(auth, { congregationId: data.congregationId, permission: PERMISSIONS.financeView });
  expect(m.prepare).toHaveBeenCalledWith(context, data.receiptId, "html", expect.any(AbortSignal), undefined);
  expect(response.headers.get("content-security-policy")).toContain("default-src 'none'");
  expect(response.headers.get("content-type")).toContain("text/html");
  expect(await response.text()).toContain("<article>");
  m.prepare.mockResolvedValue({ format: "pdf", bytes: new TextEncoder().encode("%PDF-1.7") });
  const pdf = await send({ ...data, format: "pdf" });
  expect(pdf.headers.get("content-type")).toBe("application/pdf");
  expect(pdf.headers.get("content-disposition")).toContain("comprovante.pdf");
  expect(await pdf.text()).toBe("%PDF-1.7");
  for (const reply of [response, pdf]) {
    expect(reply.status).toBe(200);
    expect(reply.headers.get("cache-control")).toContain("no-store");
    expect(reply.headers.get("x-content-type-options")).toBe("nosniff");
    expect(reply.headers.get("referrer-policy")).toBe("no-referrer");
  }
});
it("returns the exact ESC/POS bytes with a private static filename", async () => {
  const bytes = Uint8Array.of(27, 64, 0, 255, 10);
  m.prepare.mockResolvedValue({ format: "escpos", bytes });
  const result = await send({ ...data, format: "escpos" });
  expect(result.status).toBe(200);
  expect(result.headers.get("x-receipt-bytes")).toBe("5");
  expect(result.headers.get("content-type")).toBe("application/octet-stream");
  expect(result.headers.get("content-disposition")).toBe('attachment; filename="comprovante.escpos"');
  expect(result.headers.get("cache-control")).toBe("private, no-store");
  expect(result.headers.get("x-content-type-options")).toBe("nosniff");
  expect(result.headers.get("referrer-policy")).toBe("no-referrer");
  expect(new Uint8Array(await result.arrayBuffer())).toEqual(bytes);
});
it("allows the strict glyph check only on a PDF and rejects commands or ownership input", async () => {
  for (const invalid of [{ format: "escpos", checkGlyphs: true }, { format: "pdf", checkGlyphs: false },
    { format: "escpos", commands: "secret" }, { format: "escpos", churchId: data.congregationId }])
    expect((await send({ ...data, ...invalid })).status).toBe(400);
  expect(m.prepare).not.toHaveBeenCalled();
  await send({ ...data, format: "pdf", checkGlyphs: true });
  expect(m.prepare).toHaveBeenCalledWith(context, data.receiptId, "pdf", expect.any(AbortSignal), true);
});
it.each(["THERMAL_ESCPOS_UNSUPPORTED_TEXT", "THERMAL_PDF_UNSUPPORTED_TEXT"])("returns %s without receipt data", async code => {
  m.prepare.mockRejectedValueOnce(new Error(code));
  const result = await send({ ...data, format: code.includes("PDF") ? "pdf" : "escpos" });
  expect(result.status).toBe(422);
  expect(await result.json()).toMatchObject({ code });
});

it("rejects malformed, oversized and cross-origin input before preparation", async () => {
  for (const input of ["{", { ...data, receiptId: "bad" }, { ...data, churchId: data.receiptId }, { ...data, format: "url" }])
    expect((await send(input)).status).toBe(400);
  expect((await send("x".repeat(4097))).status).toBe(413);
  expect((await send(data, { "content-type": "text/plain" })).status).toBe(415);
  expect((await send(data, { origin: "https://other.test" })).status).toBe(403);
  expect((await send(data, { "sec-fetch-site": "cross-site" })).status).toBe(403);
  expect(m.prepare).not.toHaveBeenCalled();
});
it("does not prepare for expired sessions, viewers or inaccessible units", async () => {
  m.access.mockResolvedValueOnce({ status: "anonymous" });
  expect((await send()).status).toBe(401);
  m.access.mockResolvedValueOnce({ status: "ready", context: { ...auth, access: { role: "VIEWER" } } });
  expect((await send()).status).toBe(403);
  m.context.mockRejectedValueOnce(new Error("FORBIDDEN"));
  expect((await send()).status).toBe(403);
  expect(m.prepare).not.toHaveBeenCalled();
});
it.each([["RECEIPT_STATUS_CHANGED", 409], ["FORBIDDEN", 403], ["LEGACY_DATA_REQUIRES_REVIEW", 422], ["THERMAL_PDF_TOO_LONG", 422], ["private provider response", 500]])("maps %s safely", async (message, status) => {
  m.prepare.mockRejectedValue(new Error(message));
  const result = await send();
  expect(result.status).toBe(status);
  expect(result.headers.get("cache-control")).toContain("no-store");
  expect(result.headers.get("content-type")).toContain("json");
  expect(await result.text()).not.toContain("private provider response");
});
