import type { Page } from "@playwright/test";

export async function watchPrint(
  page: Page,
  platform: "desktop" | "android" | "iphone" | "ipad" | "native" = "desktop",
  mode: "active" | "expired" | "cancel" | "unavailable" | "failPrint" | "refuseEscpos" | "rejectEscpos" = "active",
) {
  await page.addInitScript(({ platform, mode }) => {
    if (window !== window.top) return;
    localStorage.setItem("eclesias:finance:paper-mm", "80");
    if (platform !== "native") {
      const device = { desktop: "Linux", android: "Android", iphone: "iPhone", ipad: "iPad" }[platform];
      Object.defineProperties(navigator, {
        userAgentData: { value: { platform: device }, configurable: true },
        userAgent: { value: device, configurable: true },
      });
    }
    Object.defineProperties(navigator, {
      userActivation: { value: { isActive: mode !== "expired" }, configurable: true },
      canShare: { configurable: true, value: ({ files }: ShareData) => mode !== "unavailable"
        && !(mode === "refuseEscpos" && files?.[0]?.name.endsWith(".escpos")) },
      share: { configurable: true, value: async (data: ShareData) => {
        const files = data.files ?? [];
        const doc = document.documentElement.dataset;
        doc.shares = String(Number(doc.shares ?? 0) + 1);
        const file = files[0];
        if (!file) {
          doc.shared = [Object.keys(data).sort().join(","), 0].join("|");
          return;
        }
        const bytes = new Uint8Array(await file.slice(0, 5).arrayBuffer());
        const marker = bytes[0] === 27 && bytes[1] === 64 ? "1b40"
          : new TextDecoder().decode(bytes) === "%PDF-" ? "%PDF-" : "invalid";
        doc.shared = [Object.keys(data).join(","), files.length, file.name, file.type, marker].join("|");
        if (mode === "rejectEscpos" && file.name.endsWith(".escpos")) throw new TypeError("Unsupported file");
        if (mode === "cancel") throw new DOMException("Cancel", "AbortError");
      } },
    });
    window.print = () => { document.documentElement.dataset.topPrinted = "yes"; };
    document.addEventListener("load", event => {
      const frame = event.target;
      if (!(frame instanceof HTMLIFrameElement) || frame.title !== "Impressão do comprovante") return;
      const target = frame.contentWindow!;
      target.print = () => {
        const doc = document.documentElement.dataset;
        doc.prints = String(Number(doc.prints ?? 0) + 1);
        const article = target.document.querySelector("article")!;
        doc.printWidth = String(Math.round(article.getBoundingClientRect().width * 25.4 / 96));
        doc.overflow = String(article.scrollWidth > article.clientWidth);
        doc.historical = article.querySelector("aside")?.textContent ?? "";
        doc.grouped = String(article.textContent?.includes("250,00"));
        if (mode === "failPrint" && doc.prints === "1") throw new Error("Driver indisponível");
        target.dispatchEvent(new Event("afterprint"));
      };
    }, true);
  }, { platform, mode });
}
export const printRoute = "/api/finance/receipts/print";
