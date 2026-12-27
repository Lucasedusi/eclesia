import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
const binary = Uint8Array.of(27, 64, 27, 116, 3, 68, 161, 10, 27, 116, 0, 10, 10, 10);
function escpos(bytes = binary, length: string | null = String(bytes.length)) {
  const headers = new Headers({ "Content-Type": "application/octet-stream" });
  if (length !== null) headers.set("X-Receipt-Bytes", length);
  return new Response(bytes, { headers });
}

function withoutAbortHelpers(missing: string) {
  const native = AbortSignal;
  vi.stubGlobal("AbortSignal", {
    any: missing === "timeout" ? native.any.bind(native) : undefined,
    timeout: missing === "any" ? native.timeout.bind(native) : undefined,
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  nav.userAgent = "Android";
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

it.each(["any", "timeout", "both"])("prepares a PDF without AbortSignal helper %s", async missing => {
  withoutAbortHelpers(missing);
  const file = await requestThermalPrint("unit", "A", "pdf", new AbortController().signal);
  expect(file).toBeInstanceOf(File);
  expect(post).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

it("does not fetch a receipt that was already cancelled", async () => {
  withoutAbortHelpers("both");
  const controller = new AbortController();
  controller.abort();
  await expect(requestThermalPrint("unit", "A", "pdf", controller.signal)).rejects.toMatchObject({ name: "AbortError" });
  expect(post).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});

it.each(["reset", "timeout"])("aborts while reading the body and clears the timeout on %s", async reason => {
  withoutAbortHelpers("any");
  const reading = Promise.withResolvers<void>();
  post.mockImplementationOnce((_url, { signal }) => {
    const response = pdf();
    response.arrayBuffer = () => new Promise<ArrayBuffer>((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      reading.resolve();
    });
    return response;
  });
  const control = printer();
  const request = control.request("A");
  await Promise.race([reading.promise, request]);
  expect(control.snapshot().phase).toBe("preparing");
  if (reason === "reset") control.reset();
  else vi.advanceTimersByTime(30_000);
  await request;
  expect(control.snapshot()).toMatchObject(reason === "reset" ? { phase: "idle" } : { phase: "failed", failure: "retry" });
  expect(share).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});

it("distinguishes Android by platform even on a tablet, desktop with sharing and iPadOS", () => {
  expect(device({ userAgent: "Linux", userAgentData: { platform: "Android" } })).toBe("android");
  expect(device({ userAgent: "Android" })).toBe("android");
  expect(device({ userAgent: "Windows" })).toBe("desktop");
  expect(device({ userAgent: "iPhone" })).toBe("iphone");
  expect(device({ userAgent: "iPad" })).toBe("ios-legacy");
  expect(device({ userAgent: "Mozilla/5.0 (iPod touch; CPU iPhone OS 15_1 like Mac OS X)" })).toBe("ios-legacy");
  expect(device({ userAgent: "Safari", platform: "MacIntel", maxTouchPoints: 0 })).toBe("desktop");
  expect(device({ userAgent: "Safari", platform: "MacIntel", maxTouchPoints: 5 })).toBe("ios-legacy");
});

it.each([["text/html", "<html>login</html>"], ["application/pdf", ""], ["application/pdf", "bad"], ["application/json", "{}"]])("rejects wrong or empty document %s %s", async (type, body) => {
  post.mockResolvedValueOnce(new Response(body, { headers: { "Content-Type": type } }));
  await expect(requestThermalPrint("unit", "receipt", "pdf", new AbortController().signal)).rejects.toThrow();
});

describe.each(["Android", "iPhone"])("%s thermal sharing", userAgent => {
  const iphone = userAgent === "iPhone";
  const format = iphone ? "escpos" : "pdf";
  beforeEach(() => {
    nav.userAgent = userAgent;
    if (iphone) post.mockImplementation(() => escpos());
  });

  it("delivers only the private file for the confirmed ID, without a link or additional fields", async () => {
    const control = printer();
    await Promise.all([control.request("receipt"), control.request("receipt")]);
    expect(post).toHaveBeenCalledTimes(1);
    const [path, options] = post.mock.calls[0];
    expect(path).toBe("/api/finance/receipts/print");
    expect(options).toMatchObject({ method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error" });
    expect(JSON.parse(options.body)).toEqual({ congregationId: "unit", receiptId: "receipt", format });
    expect(share).toHaveBeenCalledExactlyOnceWith({ files: [expect.any(File)] });
    const file = share.mock.calls[0][0].files[0];
    expect(file.name).toBe(iphone ? "comprovante.escpos" : "comprovante.pdf");
    expect(file.type).toBe(iphone ? "application/octet-stream" : "application/pdf");
    if (iphone) expect(new Uint8Array(await file.arrayBuffer())).toEqual(binary);
    else expect(await file.text()).toBe("%PDF-1.7");
    expect(canShare).toHaveBeenCalledWith({ files: [file] });
  });

  it("attempts one share without the user activation indicator", async () => {
    vi.stubGlobal("navigator", { ...nav, userActivation: undefined });
    const control = printer();
    await control.request("A");
    expect(share).toHaveBeenCalledTimes(1);
    expect(control.snapshot().phase).toBe("idle");
  });

  it.each(["share", "canShare"])("requires %s before preparing a file", async key => {
    vi.stubGlobal("navigator", { ...nav, [key]: undefined });
    const control = printer();
    await control.request("A");
    expect(control.snapshot().failure).toBe("unsupported");
    expect(post).not.toHaveBeenCalled();
    expect(share).not.toHaveBeenCalled();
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
    expect(share.mock.calls[0][0].files[0]).toBe(canShare.mock.calls[0][0].files[0]);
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

  it.each(["hidden", "replaced"])("discards a late share refusal when %s", async reason => {
    const refusal = Promise.withResolvers<void>();
    const sent = Promise.withResolvers<void>();
    share.mockImplementationOnce(() => {
      sent.resolve();
      return refusal.promise;
    });
    const control = printer();
    const first = control.request("A");
    await sent.promise;
    if (reason === "hidden") vi.stubGlobal("document", { hidden: true });
    else {
      control.reset();
      await control.request("B");
    }
    refusal.reject(new DOMException("Gesture expired", "NotAllowedError"));
    await first;
    expect(control.snapshot()).toEqual(reason === "hidden" ? { phase: "idle" } : { phase: "idle", receiptId: "B" });
    await control.continueShare();
    expect(share).toHaveBeenCalledTimes(reason === "hidden" ? 1 : 2);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("ignores stale responses after reset", async () => {
    const gate = Promise.withResolvers<Response>();
    post.mockReturnValueOnce(gate.promise);
    const control = printer();
    const before = control.request("A");
    control.reset();
    await control.request("B");
    gate.resolve(iphone ? escpos() : pdf());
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
    expect(control.snapshot()).toMatchObject({phase: "failed", failure: iphone ? "escposShare" : "unsupported"});
    expect(JSON.parse(post.mock.calls[0][1].body).format).toBe(format);
    expect(Boolean(control.snapshot().offerPdf)).toBe(iphone);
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
});

describe("iPhone ESC/POS compatibility", () => {
  beforeEach(() => {
    nav.userAgent = "iPhone";
    post.mockImplementation(() => escpos());
  });

  it.each(["AbortError", "TypeError", "DataError", "NotAllowedError"])(
    "keeps only the PDF option if the picker reports %s before the page is visible", async name => {
      const control = printer();
      const rejected = new DOMException("picker", name);
      if (name === "NotAllowedError") share.mockRejectedValueOnce(rejected);
      share.mockImplementationOnce(() => {
        vi.stubGlobal("document", { hidden: true });
        return Promise.reject(rejected);
      });
      await control.request("A");
      if (name === "NotAllowedError") await control.continueShare();
      vi.stubGlobal("document", { hidden: false });
      expect(control.snapshot()).toMatchObject({
        receiptId: "A", offerPdf: true, phase: name === "AbortError" ? "idle" : "failed",
      });
      await control.continueShare();
      expect(share).toHaveBeenCalledTimes(name === "NotAllowedError" ? 2 : 1);
      expect(vi.getTimerCount()).toBe(0);
      control.reset();
      await control.requestPdf("A");
      expect(post).toHaveBeenCalledTimes(1);
    });

  it.each([
    () => escpos(new Uint8Array()), () => escpos(binary, null), () => escpos(binary, "15"),
    () => escpos(binary.slice(1)), () => escpos(binary.slice(0, -1)), pdf,
    () => new Response("<html>login</html>"),
  ])("never dispatches invalid or truncated binary %#", async response => {
    post.mockResolvedValueOnce(response());
    const control = printer();
    await control.request("A");
    expect(control.snapshot().failure).toBe("retry");
    await control.requestPdf("A");
    expect(post).toHaveBeenCalledTimes(1);
    expect(share).not.toHaveBeenCalled();
  });

  it.each(["canShare", "AbortError", "DataError", "TypeError", "NotAllowedError", "text"])(
    "only offers PDF for the same ID after %s and never automatically", async reason => {
      if (reason === "canShare") canShare.mockReturnValueOnce(false);
      else if (reason === "text") post.mockResolvedValueOnce(Response.json({ code: "THERMAL_ESCPOS_UNSUPPORTED_TEXT" }, { status: 422 }));
      else if (reason === "TypeError") share.mockRejectedValueOnce(new TypeError("file type"));
      else share.mockRejectedValue(new DOMException("share", reason));
      const control = printer();
      await control.request("A");
      if (reason === "NotAllowedError") {
        expect(control.snapshot().phase).toBe("ready");
        await control.continueShare();
      }
      expect(control.snapshot().offerPdf).toBe(true);
      if (reason === "AbortError") expect(control.snapshot().failure).toBeUndefined();
      if (reason === "text") expect(control.snapshot().failure).toBe("escposText");
      await control.requestPdf("B");
      expect(post).toHaveBeenCalledTimes(1);
      share.mockReset().mockRejectedValueOnce(new DOMException("cancel", "AbortError"));
      post.mockResolvedValueOnce(pdf());
      await Promise.all([control.requestPdf("A"), control.requestPdf("A")]);
      expect(JSON.parse(post.mock.calls[1][1].body)).toEqual({
        receiptId: "A", congregationId: "unit", format: "pdf", checkGlyphs: true,
      });
      expect(share).toHaveBeenCalledExactlyOnceWith({ files: [expect.any(File)] });
      expect(share.mock.calls[0][0].files[0].name).toBe("comprovante.pdf");
      expect(control.snapshot().offerPdf).toBeFalsy();
      await control.requestPdf("A");
      expect(post).toHaveBeenCalledTimes(2);
    });

  it.each([401, 403, 409, 422, 500])("does not bypass HTTP %s with another format", async status => {
    post.mockResolvedValueOnce(Response.json({}, { status }));
    const control = printer();
    await control.request("A");
    await control.requestPdf("A");
    expect(post).toHaveBeenCalledTimes(1);
    expect(share).not.toHaveBeenCalled();
  });

  it("checks PDF coverage and removes an offer on reset", async () => {
    const control = printer();
    canShare.mockReturnValue(false);
    await control.request("A");
    control.reset();
    await control.requestPdf("A");
    expect(post).toHaveBeenCalledTimes(1);
    await control.request("B");
    post.mockResolvedValueOnce(Response.json({ code: "THERMAL_PDF_UNSUPPORTED_TEXT" }, { status: 422 }));
    await control.requestPdf("B");
    expect(control.snapshot().failure).toBe("pdfText");
    expect(control.snapshot().offerPdf).toBeFalsy();
    expect(share).not.toHaveBeenCalled();
  });

  it("shares the fallback PDF on the second tap without another fetch on older WebKit", async () => {
    withoutAbortHelpers("both");
    canShare.mockReturnValueOnce(false);
    const control = printer();
    await control.request("A");
    nav.userActivation.isActive = false;
    post.mockResolvedValueOnce(pdf());
    await control.requestPdf("A");
    expect(control.snapshot().phase).toBe("ready");
    await control.continueShare();
    expect(post).toHaveBeenCalledTimes(2);
    expect(share.mock.calls[0][0].files[0].name).toBe("comprovante.pdf");
    expect(vi.getTimerCount()).toBe(0);
  });
});
