export type ReceiptPlatform = "android" | "iphone" | "ios-legacy" | "desktop";

export function receiptPlatform(nav: Navigator): ReceiptPlatform {
  // iPod user agents may also contain "CPU iPhone OS".
  if (/iPad|iPod/.test(nav.userAgent) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1)) return "ios-legacy";
  if (/iPhone/.test(nav.userAgent)) return "iphone";
  const hints = (nav as Navigator & { userAgentData?: { platform?: string } }).userAgentData;
  return hints?.platform === "Android" || /Android/i.test(nav.userAgent) ? "android" : "desktop";
}

type Failure = "changed" | "access" | "review" | "long" | "unsupported" | "retry";
class PrintFailure extends Error {
  constructor(readonly reason: Failure) { super(reason); }
}

export async function requestThermalPrint(
  unit: string,
  receiptId: string,
  format: "html" | "pdf",
  signal: AbortSignal,
): Promise<string | File> {
  if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
  if (typeof AbortSignal.any === "function" && typeof AbortSignal.timeout === "function") {
    return fetchThermalPrint(unit, receiptId, format, AbortSignal.any([signal, AbortSignal.timeout(30_000)]));
  }

  // Older WebKit needs cancellation and the deadline to cover the response body too.
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, 30_000);
  try {
    return await fetchThermalPrint(unit, receiptId, format, controller.signal);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
}

async function fetchThermalPrint(
  unit: string,
  receiptId: string,
  format: "html" | "pdf",
  signal: AbortSignal,
): Promise<string | File> {
  const response = await fetch("/api/finance/receipts/print", {
    method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ congregationId: unit, receiptId, format }),
  });
  if (response.status === 401 || response.status === 403 || response.redirected) throw new PrintFailure("access");
  if (response.status === 409) throw new PrintFailure("changed");
  if (response.status === 422) {
    const data = await response.json();
    throw new PrintFailure(data?.code === "THERMAL_PDF_TOO_LONG" ? "long" : "review");
  }
  if (!response.ok) throw new PrintFailure("retry");
  const mime = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (format === "html" && mime === "text/html") {
    const html = await response.text();
    if (html.startsWith("<!doctype html>") && html.endsWith("</html>")) return html;
  }
  if (format === "pdf" && mime === "application/pdf") {
    const bytes = await response.arrayBuffer();
    if (new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-")
      return new File([bytes], "comprovante.pdf", { type: mime });
  }
  throw new PrintFailure("retry");
}

function printReceiptFrame(html: string, signal: AbortSignal, onPrint: () => void): Promise<void> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const original = document.activeElement;
    const frame = document.createElement("iframe");
    frame.sandbox.add("allow-same-origin", "allow-modals");
    frame.referrerPolicy = "no-referrer";
    frame.title = "Impressão do comprovante";
    frame.tabIndex = -1;
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;top:0;left:-10000px;width:58mm;height:1px;border:0;pointer-events:none";
    let settled = false;
    let started = false;
    let timer = window.setTimeout(fail, 15000);
    function finish(error?: Error) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", fail);
      frame.remove();
      if (started && original instanceof HTMLElement && original.isConnected && document.activeElement === document.body)
        original.focus({ preventScroll: true });
      if (error) reject(error);
      else resolve();
    }
    function fail() { finish(new PrintFailure("retry")); }
    signal.addEventListener("abort", fail, { once: true });
    frame.onerror = fail;
    frame.onload = async () => {
      try {
        const target = frame.contentWindow;
        if (!target || !target.document.querySelector("article")) return fail();
        frame.onload = null;
        await Promise.all([
          target.document.fonts.ready,
          ...Array.from(target.document.images, image => image.decode().catch(() => image.remove())),
        ]);
        if (settled || signal.aborted) return;
        clearTimeout(timer);
        target.onafterprint = () => finish();
        started = true;
        onPrint();
        target.focus();
        target.print();
        // Some drivers omit afterprint. Keep the frame alive during an open dialog.
        function release() {
          if (!document.hasFocus() || target?.matchMedia("print").matches) {
            timer = window.setTimeout(release, 1000);
          } else finish();
        }
        if (!settled) timer = window.setTimeout(release, 1500);
      } catch { fail(); }
    };
    frame.srcdoc = html;
    document.body.appendChild(frame);
  });
}

type PrintState = {
  phase: "idle" | "preparing" | "ready" | "dispatching" | "failed";
  receiptId?: string;
  failure?: Failure;
};
const idle: PrintState = { phase: "idle" };
const shareLifetime = 30_000;

// One controller lives above the form's keyed reset, or in the current details panel.
export function createReceiptPrinter(unit: string) {
  const listeners = new Set<() => void>();
  let state = idle;
  let active: AbortController | undefined;
  let pending: { file: File; until: number; timer: ReturnType<typeof setTimeout> } | undefined;

  function update(next: PrintState) {
    state = next;
    listeners.forEach(listener => listener());
  }
  function discard() {
    clearTimeout(pending?.timer);
    pending = undefined;
  }
  function reset() {
    active?.abort();
    active = undefined;
    discard();
    update(idle);
  }
  function waitForTap(receiptId: string, file: File, until: number) {
    const remaining = until - Date.now();
    // The native picker can hide the page before it rejects the share.
    if (remaining <= 0 || globalThis.document?.hidden) return reset();
    pending = { file, until, timer: setTimeout(reset, remaining) };
    update({ phase: "ready", receiptId });
  }
  async function send(receiptId: string, file: File, signal: AbortSignal, until?: number) {
    update({ phase: "dispatching", receiptId });
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof DOMException && error.name === "NotAllowedError" && until !== undefined)
        return waitForTap(receiptId, file, until);
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        update({ phase: "failed", receiptId, failure: "retry" });
        return;
      }
    }
    if (!signal.aborted) update({ phase: "idle", receiptId });
  }
  async function continueShare() {
    const { receiptId } = state;
    if (state.phase !== "ready" || !pending || !receiptId || !active) return;
    if (Date.now() >= pending.until) return reset();
    const { file } = pending;
    discard();
    await send(receiptId, file, active.signal);
  }
  async function request(receiptId: string) {
    if (state.phase === "preparing" || state.phase === "dispatching") return;
    reset();
    active = new AbortController();
    const { signal } = active;
    update({ phase: "preparing", receiptId });
    try {
      const platform = receiptPlatform(navigator);
      const sharePdf = platform === "android" || platform === "iphone";
      if (sharePdf && (!globalThis.isSecureContext || !navigator.share || !navigator.canShare))
        throw new PrintFailure("unsupported");
      const result = await requestThermalPrint(unit, receiptId, sharePdf ? "pdf" : "html", signal);
      if (signal.aborted) return;
      if (typeof result === "string") {
        await printReceiptFrame(result, signal, () => update({ phase: "dispatching", receiptId }));
        if (!signal.aborted) update({ phase: "idle", receiptId });
        return;
      }
      const until = Date.now() + shareLifetime;
      if (!navigator.canShare({ files: [result] })) throw new PrintFailure("unsupported");
      if (navigator.userActivation?.isActive === false) return waitForTap(receiptId, result, until);
      await send(receiptId, result, signal, until);
    } catch (error) {
      if (!signal.aborted) update({ phase: "failed", receiptId, failure: error instanceof PrintFailure ? error.reason : "retry" });
    }
  }
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    snapshot: () => state,
    request, continueShare, reset,
  };
}
