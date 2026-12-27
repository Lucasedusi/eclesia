import { devices, expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { seedLegacyGroup } from "./finance-legacy-group";
import { printRoute, watchPrint } from "./finance-print-device";

test.use({ ...devices["iPhone 13"], browserName: "webkit", serviceWorkers: "block" });
test.beforeEach(() => {
  test.skip(!process.env.E2E_STORAGE_STATE || !process.env.E2E_FINANCE_FIXTURE, "Requires local financial fixture");
});

async function openReceipt(page: Page, mode: "active" | "expired" | "refuseEscpos" | "rejectEscpos") {
  const { unitId } = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
  const id = await seedLegacyGroup("Atendimento no iPhone", "2026-10-11");
  const attempts: { receiptId: string; format: string }[] = [];
  page.on("request", request => {
    if (request.url().endsWith(printRoute)) attempts.push(request.postDataJSON());
  });
  await watchPrint(page, "native", mode);
  await page.goto(`/financeiro/comprovantes/${id}?unidade=${unitId}&mes=2026-10&imprimir=1`);
  expect(await page.evaluate(() => navigator.userAgent)).toContain("iPhone");
  const print = page.getByRole("button", { name: "Imprimir comprovante" });
  await expect(print).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Largura do papel" })).toHaveCount(0);
  await expect(page.getByTestId("receipt-item")).toHaveCount(2);
  expect(attempts).toEqual([]);
  return { print, attempts, id, unitId, html: page.locator("html") };
}

test("iPhone WebKit shares a single prepared file after rotation", async ({ page, context, browserName }) => {
  expect(browserName).toBe("webkit");
  const { print, attempts, id, unitId, html } = await openReceipt(page, "expired");
  await print.tap();
  const choose = page.getByRole("button", { name: "Escolher aplicativo" });
  await expect(choose).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await choose.tap();
  await expect(html).toHaveAttribute("data-shared", "files|1|comprovante.escpos|application/octet-stream|1b40");
  await expect(html).toHaveAttribute("data-shares", "1");
  await expect(html).not.toHaveAttribute("data-prints", /.+/);
  await expect(html).not.toHaveAttribute("data-top-printed", /.+/);
  expect(attempts).toEqual([{ congregationId: unitId, receiptId: id, format: "escpos" }]);
  expect(context.pages()).toHaveLength(1);
});

for (const mode of ["refuseEscpos", "rejectEscpos"] as const) {
  test(`WebKit requires a separate tap for the fallback after ${mode}`, async ({ page }) => {
    const { print, attempts, id, unitId, html } = await openReceipt(page, mode);
    const fallback = page.getByRole("button", { name: "Usar PDF" });
    await expect(fallback).toHaveCount(0);
    await print.tap();
    await expect(fallback).toBeVisible();
    await expect(page.locator(".thermal-print-status")).toContainText("arquivo da impressora");
    expect(attempts.map(a => a.format)).toEqual(["escpos"]);
    await fallback.tap();
    await expect(html).toHaveAttribute("data-shared", "files|1|comprovante.pdf|application/pdf|%PDF-");
    await expect(html).toHaveAttribute("data-shares", mode === "refuseEscpos" ? "1" : "2");
    expect(attempts[1]).toEqual({ congregationId: unitId, receiptId: id, format: "pdf", checkGlyphs: true });
    await expect(fallback).toHaveCount(0);
    await expect(print).toBeFocused();
  });
}

test("iPhone WebKit never restores a pending file after visiting another unit", async ({ page }) => {
  const { headquartersId } = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
  const { print, attempts, html } = await openReceipt(page, "expired");
  await print.tap();
  const choose = page.getByRole("button", { name: "Escolher aplicativo" });
  await expect(choose).toBeVisible();
  await page.goto(`/financeiro/lancamentos?unidade=${headquartersId}&mes=2026-10`);
  await expect(choose).toHaveCount(0);
  await page.goBack();
  await expect(print).toBeVisible();
  await expect(choose).toHaveCount(0);
  await expect(html).not.toHaveAttribute("data-shares", /.+/);
  expect(attempts).toHaveLength(1);
});

for (const fallback of [false, true]) {
  test(`iPhone WebKit discards a slow ${fallback ? "PDF" : "ESC/POS"} response when hidden before dispatch`, async ({ page }) => {
    const { print, attempts, html } = await openReceipt(page, fallback ? "refuseEscpos" : "active");
    const action = fallback ? page.getByRole("button", { name: "Usar PDF" }) : print;
    if (fallback) {
      await print.tap();
      await expect(action).toBeVisible();
    }
    const pending = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const released = Promise.withResolvers<void>();
    await page.route("**" + printRoute, async route => {
      const response = await route.fetch();
      pending.resolve();
      await release.promise;
      await route.fulfill({ response });
      released.resolve();
    });
    try {
      await action.evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
      await pending.promise;
      await expect(print).toHaveAttribute("aria-busy", "true");
      await expect(print.locator(".finance-spin")).toBeVisible();
      await page.evaluate(() => {
        Object.defineProperty(document, "hidden", { configurable: true, value: true });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await expect(print).toHaveAttribute("aria-busy", "false");
    } finally {
      release.resolve();
    }
    await page.evaluate(() => {
      Reflect.deleteProperty(document, "hidden");
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await released.promise;
    expect(attempts.map(a => a.format)).toEqual(fallback ? ["escpos", "pdf"] : ["escpos"]);
    await expect(page.getByRole("button", { name: "Usar PDF" })).toHaveCount(0);
    await expect(html).not.toHaveAttribute("data-shares", /.+/);
    await expect(page.getByRole("button", { name: "Escolher aplicativo" })).toHaveCount(0);
  });
}
