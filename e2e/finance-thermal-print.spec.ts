import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { seedLegacyGroup } from "./finance-legacy-group";
import { printRoute, watchPrint } from "./finance-print-device";

test.beforeEach(() => {
  test.skip(!process.env.E2E_STORAGE_STATE || !process.env.E2E_FINANCE_FIXTURE,
    "Requires authenticated local financial fixture");
});

async function openReceipt(page: Page) {
  const f = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
  const id = await seedLegacyGroup("NomeFictício".repeat(6), "2026-10-12");
  const attempts: { receiptId: string; format: string }[] = [];
  page.on("request", r => {
    if (r.url().endsWith(printRoute)) attempts.push(r.postDataJSON());
  });
  await page.goto(`/financeiro/comprovantes/${id}?unidade=${f.unitId}&mes=2026-10&imprimir=1`);
  const action = page.getByRole("button", { name: "Imprimir comprovante", exact: true });
  await expect(action).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Largura do papel" })).toHaveCount(0);
  expect(attempts).toEqual([]);
  return { action, id, attempts, url: page.url(), html: page.locator("html") };
}

for (const width of [320, 1366]) {
  test(`desktop direct print at ${width}px uses a single 48 mm frame and keeps the consultation`, async ({ page, context }) => {
    await watchPrint(page);
    await page.setViewportSize({ width, height: 800 });
    const { action, id, attempts, url, html } = await openReceipt(page);
    await action.click();
    await expect(html).toHaveAttribute("data-prints", "1");
    await expect(html).toHaveAttribute("data-print-width", "48");
    await expect(html).toHaveAttribute("data-overflow", "false");
    await expect(html).toHaveAttribute("data-grouped", "true");
    await expect(html).not.toHaveAttribute("data-top-printed", "yes");
    await expect(page.locator("iframe")).toHaveCount(0);
    await expect(action).toBeFocused();
    expect(attempts).toEqual([expect.objectContaining({ receiptId: id, format: "html" })]);
    expect(context.pages()).toHaveLength(1);
    expect(page.url()).toBe(url);
    expect(await page.evaluate(() => localStorage.getItem("eclesias:finance:paper-mm"))).toBe("80");
  });
}

test("desktop keeps one busy control during a slow print and restores focus", async ({ page }) => {
  await watchPrint(page);
  const { action, attempts, html } = await openReceipt(page);
  const release = Promise.withResolvers<void>();
  await page.route("**" + printRoute, async route => {
    await release.promise;
    await route.continue();
  });
  const before = await action.boundingBox();
  try {
    await action.click();
    await action.press("Enter");
    await expect(action).toHaveAttribute("aria-busy", "true");
    await expect(action.locator("svg")).toHaveCount(1);
    await expect(action.locator(".lucide-loader-circle")).toBeVisible();
    await expect(page.getByText(/Preparando comprovante|Abrindo impressão/)).toHaveCount(0);
    expect((await action.boundingBox())?.width).toBe(before?.width);
    expect(attempts).toHaveLength(1);
  } finally { release.resolve(); }
  await expect(html).toHaveAttribute("data-prints", "1");
  await expect(action).toHaveAttribute("aria-busy", "false");
  await expect(action).toBeFocused();
});

for (const platform of ["android", "iphone"] as const) {
  const format = platform === "iphone" ? "escpos" : "pdf";
  for (const mode of ["expired", "cancel", "unavailable", "active"] as const) {
    test(`${platform} ${mode} stays on the ${format} channel`, async ({ page, context }) => {
      await watchPrint(page, platform, mode);
      await page.setViewportSize({ width: mode === "expired" ? 1366 : 320, height: 800 });
      const { action, id, attempts, html } = await openReceipt(page);
      await action.click();
      if (mode === "expired") {
        const choose = page.getByRole("button", { name: "Escolher aplicativo" });
        await expect(choose).toBeVisible();
        await expect(page.getByText(/Thermer|RawBT/)).toHaveCount(0);
        await expect(html).not.toHaveAttribute("data-shares", "1");
        await choose.click();
      }
      if (mode === "unavailable") await expect(page.locator(".thermal-print-status").getByRole("alert"))
        .toContainText(platform === "iphone" ? "arquivo da impressora" : "outro dispositivo");
      else {
        await expect(html).toHaveAttribute("data-shared", platform === "iphone"
          ? "files|1|comprovante.escpos|application/octet-stream|1b40" : "files|1|comprovante.pdf|application/pdf|%PDF-");
        await expect(html).toHaveAttribute("data-shares", "1");
      }
      if (mode === "cancel") await expect(page.locator(".thermal-print-status").getByRole("alert")).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Usar PDF" })).toHaveCount(
        platform === "iphone" && (mode === "cancel" || mode === "unavailable") ? 1 : 0);
      expect(attempts).toEqual([expect.objectContaining({ receiptId: id, format })]);
      await expect(html).not.toHaveAttribute("data-prints", "1");
      await expect(page.getByRole("button", { name: "Imprimir pelo navegador" })).toHaveCount(0);
      await expect(page.getByText(/Thermer|RawBT/)).toHaveCount(0);
      await expect(html).not.toHaveAttribute("data-top-printed", "yes");
      expect(context.pages()).toHaveLength(1);
    });
  }

  test(`${platform} handles a long PDF with no alternate print`, async ({ page }) => {
    await watchPrint(page, platform, platform === "iphone" ? "refuseEscpos" : "active");
    const { action, attempts } = await openReceipt(page);
    const pdf = page.getByRole("button", { name: "Usar PDF" });
    if (platform === "iphone") {
      await action.click();
      await expect(pdf).toBeVisible();
    }
    await page.route("**" + printRoute, route => route.fulfill({ status: 422, json: { code: "THERMAL_PDF_TOO_LONG" } }));
    await (platform === "iphone" ? pdf : action).click();
    await expect(page.locator(".thermal-print-status").getByRole("alert")).toContainText("desktop");
    await expect(page.getByText(/Thermer|RawBT|Imprimir pelo navegador/)).toHaveCount(0);
    expect(attempts.map(a => a.format)).toEqual(platform === "iphone" ? ["escpos", "pdf"] : ["pdf"]);
  });

  test(`leaving the page or losing access discards the pending ${platform} file`, async ({ page }) => {
    await watchPrint(page, platform, "expired");
    await page.clock.install();
    const { action, attempts, html } = await openReceipt(page);
    const choose = page.getByRole("button", { name: "Escolher aplicativo" });
    await action.click();
    await expect(choose).toBeVisible();
    await page.clock.fastForward(30_001);
    await expect(choose).toHaveCount(0);
    await action.click();
    await expect(choose).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
    await expect(choose).toHaveCount(0);
    await action.click();
    await expect(choose).toBeVisible();
    await page.route("**" + printRoute, route => route.fulfill({ status: 403 }));
    await page.clock.fastForward(30_001);
    await action.click();
    await expect(page.getByText(/verificar seu acesso/)).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
    await expect(page.locator("article.financial-receipt")).toHaveCount(0);
    await expect(choose).toHaveCount(0);
    await expect(action).toBeDisabled();
    expect(attempts.map(a => a.format)).toEqual([format, format, format, format]);
    await expect(html).not.toHaveAttribute("data-shares", "1");
  });
}

for (const [status, message] of [
  [401, "Atualize a página ou entre novamente para verificar seu acesso."],
  [409, "A situação do comprovante mudou. Atualize a página antes de imprimir."],
  [422, "Confira os dados do comprovante antes de imprimir."],
  [200, "Não foi possível abrir a impressão."],
] as const) {
  test(`iphone rejects an unusable response (${status})`, async ({ page }) => {
    await watchPrint(page, "iphone");
    const { action, html, attempts } = await openReceipt(page);
    await page.route("**" + printRoute, route => route.fulfill(status === 200
      ? { status, contentType: "application/pdf", body: "invalid" }
      : { status, json: { code: "LEGACY_DATA_REQUIRES_REVIEW" } }));
    await action.click();
    await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();
    expect(attempts.map(request => request.format)).toEqual(["escpos"]);
    await expect(page.getByRole("button", { name: "Usar PDF" })).toHaveCount(0);
    await expect(html).not.toHaveAttribute("data-shares", /.+/);
    if (status === 401) await expect(page.locator("article.financial-receipt")).toHaveCount(0);
    if (status !== 200) await expect(action).toBeDisabled();
  });
}

test("iphone without file sharing never prepares a document", async ({ page }) => {
  await watchPrint(page, "iphone");
  const { action, html, attempts } = await openReceipt(page);
  await page.evaluate(() => Object.defineProperty(navigator, "share", { value: undefined }));
  await action.click();
  await expect(page.getByRole("alert").filter({ hasText: "Este dispositivo não permite compartilhar arquivos. Tente imprimir em outro dispositivo." })).toBeVisible();
  expect(attempts).toEqual([]);
  await expect(html).not.toHaveAttribute("data-prints", /.+/);
});

test("a viewer may consult a receipt but cannot prepare a print. A different unit is also denied", async ({ page, browser }) => {
  const f = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
  const id = await seedLegacyGroup("Consulta fictícia", "2026-10-14");
  const view = await browser.newPage({ storageState: "tmp/finance-observer-session.json" });
  const url = `/financeiro/comprovantes/${id}?unidade=${f.unitId}&mes=2026-10&imprimir=1`;
  await watchPrint(view, "iphone");
  await view.goto(url);
  await expect(view.getByRole("article")).toContainText("Consulta fictícia");
  await expect(view.getByRole("button", { name: /Imprimir/ })).toHaveCount(0);
  await page.goto(url);
  for (const [target, congregationId] of [[view, f.unitId], [page, f.headquartersId]] as const) {
    for (const format of ["pdf", "escpos"]) {
      const result = await target.evaluate(async ({ congregationId, id, printRoute, format }) => {
        const res = await fetch(printRoute, {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ congregationId, receiptId: id, format }),
        });
        return [res.status, res.headers.get("Cache-Control")];
      }, { congregationId, id, printRoute, format });
      expect(result[0]).toBe(403);
      expect(String(result[1]).split(/, */)).toEqual(expect.arrayContaining(["private", "no-store"]));
    }
  }
  await view.close();
});

test("hiding the page while the frame loads cancels the print before dispatch", async ({ page }) => {
  await watchPrint(page);
  const { action, html } = await openReceipt(page);
  await page.evaluate(() => {
    document.addEventListener("load", event => {
      if (!(event.target instanceof HTMLIFrameElement)) return;
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
      Reflect.deleteProperty(document, "hidden");
      document.dispatchEvent(new Event("visibilitychange"));
      document.documentElement.dataset.visibilityChanged = "yes";
    }, true);
  });
  await action.click();
  await expect(html).toHaveAttribute("data-visibility-changed", "yes");
  await expect(page.locator("iframe")).toHaveCount(0);
  await expect(html).not.toHaveAttribute("data-prints", "1");
  await expect(action).toBeEnabled();
});

test("an anonymous POST is denied by the deployed proxy without a login redirect", async ({ playwright, baseURL }) => {
  const client = await playwright.request.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  try {
    const response = await client.post(printRoute, { data: {}, headers: { Origin: baseURL! }, maxRedirects: 0 });
    expect(response.status()).toBe(401);
    expect(response.headers()["cache-control"]).toContain("no-store");
  } finally {
    await client.dispose();
  }
});
