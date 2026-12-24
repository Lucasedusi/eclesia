import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createReceiptPrinter, receiptPlatform, requestThermalPrint } from "./finance-thermal-print";

const share = vi.fn(), canShare = vi.fn(), post = vi.fn(), print = vi.fn();
const nav = { userAgent: "Android", userActivation: { isActive: true }, share, canShare };
function device(overrides: object) {
  return receiptPlatform({ ...nav, ...overrides } as unknown as Navigator);
}
function printer() {
  return createReceiptPrinter("unit");
}
const pdf = () => new Response("%PDF-1.7", { headers: { "Content-Type": "application/pdf" } });

beforeEach(() => {
  vi.useFakeTimers();
  nav.userActivation.isActive = true;
  vi.stubGlobal("navigator", nav);
  vi.stubGlobal("isSecureContext", true);
  vi.stubGlobal("fetch", post.mockImplementation(pdf));
  vi.stubGlobal("print", print);
  canShare.mockReturnValue(true);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.resetAllMocks();
});

it("distinguishes Android by platform even on a tablet, desktop with sharing and iPadOS", () => {
  expect(device({ userAgent: "Linux", userAgentData: { platform: "Android" } })).toBe("android");
  expect(device({ userAgent: "Android" })).toBe("android");
  expect(device({ userAgent: "Windows" })).toBe("desktop");
  expect(device({ userAgent: "iPhone" })).toBe("ios");
  expect(device({ userAgent: "Safari", platform: "MacIntel", maxTouchPoints: 5 })).toBe("ios");
});

it("only delivers a private PDF with the exact confirmed ID and no link or additional fields", async () => {
  const control = printer();
  await Promise.all([control.request("receipt"), control.request("receipt")]);
  expect(post).toHaveBeenCalledTimes(1);
  const [path, options] = post.mock.calls[0];
  expect(path).toBe("/api/finance/receipts/print");
  expect(options).toMatchObject({ method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error" });
  expect(JSON.parse(options.body)).toEqual({ congregationId: "unit", receiptId: "receipt", format: "pdf" });
  expect(share).toHaveBeenCalledExactlyOnceWith({ files: [expect.any(File)] });
  const file = share.mock.calls[0][0].files[0];
  expect(file.name).toBe("comprovante.pdf");
  expect(file.type).toBe("application/pdf");
  expect(await file.text()).toBe("%PDF-1.7");
  expect(canShare).toHaveBeenCalledWith({ files: [file] });
});

it.each([["text/html", "<html>login</html>"], ["application/pdf", ""], ["application/pdf", "bad"], ["application/json", "{}"]])("rejects wrong or empty document %s %s", async (type, body) => {
  post.mockResolvedValueOnce(new Response(body, { headers: { "Content-Type": type } }));
  await expect(requestThermalPrint("unit", "receipt", "pdf", new AbortController().signal)).rejects.toThrow();
});

it("continues once on the next gesture without another request", async () => {
  nav.userActivation.isActive = false;
  const control = printer();
  await control.request("A");
  expect(control.snapshot().phase).toBe("ready");
  expect(share).not.toHaveBeenCalled();
  nav.userActivation.isActive = true;
  const first = control.continueShare();
  expect(share).toHaveBeenCalledTimes(1);
  await Promise.all([first, control.continueShare()]);
  expect(post).toHaveBeenCalledTimes(1);
  expect(share).toHaveBeenCalledTimes(1);
  expect(control.snapshot().phase).toBe("idle");
});

it.each(["reset", "expire", "sleep"])("discards an unused document on %s", async reason => {
  nav.userActivation.isActive = false;
  const control = printer();
  await control.request("A");
  if (reason === "reset") control.reset();
  if (reason === "expire") vi.advanceTimersByTime(30000);
  if (reason === "sleep") vi.setSystemTime(Date.now() + 30000);
  await control.continueShare();
  expect(share).not.toHaveBeenCalled();
  expect(control.snapshot().phase).not.toBe("ready");
});

it("ignores stale responses after reset", async () => {
  const gate = Promise.withResolvers<Response>();
  post.mockReturnValueOnce(gate.promise);
  const control = printer();
  const before = control.request("A");
  control.reset();
  await control.request("B");
  gate.resolve(pdf());
  await before;
  expect(share).toHaveBeenCalledTimes(1);
  expect(control.snapshot().receiptId).toBe("B");
});

it.each([["AbortError", "idle"], ["NotAllowedError", "ready"], ["DataError", "failed"]])("handles %s without automatic fallback or another audit", async (name, phase) => {
  share.mockRejectedValue(new DOMException("failure", name));
  const control = printer();
  await control.request("A");
  expect(control.snapshot().phase).toBe(phase);
  if (phase === "ready") {
    await control.continueShare();
    expect(control.snapshot().phase).toBe("failed");
  }
  expect(post).toHaveBeenCalledTimes(1);
  expect(print).not.toHaveBeenCalled();
});

it("does not switch to HTML when sharing is unavailable", async () => {
  const control = printer();
  canShare.mockReturnValue(false);
  await control.request("A");
  expect(control.snapshot()).toMatchObject({phase: "failed", failure: "unsupported"});
  expect(JSON.parse(post.mock.calls[0][1].body).format).toBe("pdf");
  vi.stubGlobal("isSecureContext", false);
  await control.request("B");
  expect(post).toHaveBeenCalledTimes(1);
  expect(share).not.toHaveBeenCalled();
  expect(print).not.toHaveBeenCalled();
});

it("discards a pending copy when switching receipt and receiving a denial", async () => {
  const control = printer();
  nav.userActivation.isActive = false;
  await control.request("A");
  post.mockResolvedValueOnce(new Response("{}", { status: 403 }));
  await control.request("B");
  await control.continueShare();
  expect(control.snapshot().failure).toBe("access");
  expect(share).not.toHaveBeenCalled();
});

it("asks for a refresh after a concurrent change of receipt status", async () => {
  post.mockResolvedValueOnce(new Response("{}", { status: 409 }));
  const control = printer();
  await control.request("A");
  expect(control.snapshot().failure).toBe("changed");
  expect(share).not.toHaveBeenCalled();
  expect(print).not.toHaveBeenCalled();
});
