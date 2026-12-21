import { expect, test } from "@playwright/test";

const assets = "/identidade/v1-1/financeiro";
const faviconSizes = [16, 24, 32, 48];

test.use({ storageState: { cookies: [], origins: [] } });

test("public finance PWA assets are installable and do not reveal data", async ({ request }) => {
  const manifestResponse = await request.get("/financeiro.webmanifest", { maxRedirects: 0 });
  expect(manifestResponse.status()).toBe(200);
  const manifest = await manifestResponse.json();
  expect(manifest.start_url).toBe("/financeiro");
  expect(manifest.display).toBe("standalone");
  expect(manifest.id).toBe("/financeiro");
  expect(manifest.scope).toBe("/");
  expect(manifest.icons).toHaveLength(4);
  for (const path of [
    "/financeiro-icon.svg", "/financeiro-icon-192.png", "/financeiro-icon-512.png",
    "/financeiro-apple-icon.png", "/financeiro-apple-icon.png?v=1.1",
    "/financeiro-sw.js", "/financeiro-offline.html",
    ...manifest.icons.map((icon: { src: string }) => icon.src),
    ...faviconSizes.map(size => `${assets}/favicon/financeiro-${size}.png`),
  ]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
    if (path.includes(".png")) expect(response.headers()["content-type"]).toContain("image/png");
  }
  const worker = await request.get("/financeiro-sw.js");
  expect(worker.headers()["cache-control"]).toContain("no-cache");
  expect(worker.headers()["service-worker-allowed"]).toBe("/");
  const offline = await (await request.get("/financeiro-offline.html")).text();
  expect(offline).toContain("Sem conexão");
  expect(offline).not.toContain("congregação");
});

test.describe("authenticated finance PWA", () => {
  test.use({ storageState: process.env.E2E_STORAGE_STATE });

  test.beforeEach(() => {
    test.skip(!process.env.E2E_STORAGE_STATE || !process.env.E2E_FINANCE_FIXTURE, "Requires authenticated local financial fixture");
  });

  test("isola a identidade de instalação e os favicons do Financeiro", async ({ page }) => {
    await page.goto("/financeiro");
    await expect(page).toHaveTitle("Financeiro | Eklesias");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/financeiro.webmanifest");
    for (const name of ["application-name", "apple-mobile-web-app-title"]) {
      await expect(page.locator(`meta[name="${name}"]`)).toHaveAttribute("content", "Financeiro");
    }
    const apple = page.locator('link[rel="apple-touch-icon"]');
    await expect(apple).toHaveAttribute("href", "/financeiro-apple-icon.png?v=1.1");
    await expect(apple).toHaveAttribute("sizes", "180x180");
    await expect(page.locator('link[rel="icon"]')).toHaveCount(faviconSizes.length);
    for (const size of faviconSizes) {
      const icon = page.locator(`link[rel="icon"][sizes="${size}x${size}"]`);
      await expect(icon).toHaveAttribute("href", `${assets}/favicon/financeiro-${size}.png`);
      await expect(icon).toHaveAttribute("type", "image/png");
    }
  });

  test("preserva o espaço da marca na barra aberta e recolhida", async ({ page }) => {
    await page.goto("/financeiro");
    const logo = page.getByRole("img", { name: "Eklesias Financeiro" });
    await expect(logo.locator("b")).toHaveText("Eklesias");
    await expect(logo.locator("small")).toHaveText("FIN");
    const symbol = logo.locator("span");
    const notice = page.locator(".finance-bottom .notice");
    await expect(notice).toContainText("Servir com transparência.");
    const giro = /financeiro-branco\.svg/;
    const decoration = notice.locator("span");
    await expect(decoration).toHaveCSS("background-image", giro);
    for (const width of [1440, 1024]) {
      await page.setViewportSize({ width, height: 960 });
      await expect(decoration).toHaveCSS("width", "20px");
      await expect(decoration).toHaveCSS("height", "20px");
      await expect(symbol).toBeVisible();
      await expect(symbol).toHaveCSS("background-image", giro);
      await expect(symbol).toHaveCSS("width", "35px");
      await expect(symbol).toHaveCSS("height", "38px");
    }
    await page.getByRole("button", { name: "Recolher menu" }).click();
    await expect(logo.locator("b")).toBeHidden();
    await expect(symbol).toBeVisible();
    await expect(symbol).toHaveCSS("width", "35px");
    await expect(symbol).toHaveCSS("height", "38px");
  });

  test("starts in finance, keeps private responses out of HTTP cache, and falls back offline", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const response = await page.goto("/financeiro");
    expect(response?.headers()["cache-control"]).toContain("no-store");
    await page.getByRole("button", { name: "Mais", exact: true }).click();
    await expect(page.getByRole("group", { name: "Mais opções" }).getByRole("button", { name: "Instalar aplicativo" })).toBeVisible();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) await new Promise<void>((resolve) => navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true }));
    });
    const cacheEntries = await page.evaluate(async () => {
      const names = await caches.keys();
      const entries = await Promise.all(names.filter((name) => name.startsWith("eclesias-finance-offline-")).map(async (name) => (await caches.open(name)).keys()));
      return entries.flat().map((entry) => new URL(entry.url).pathname);
    });
    expect(cacheEntries).toEqual(["/financeiro-offline.html"]);
    await page.context().setOffline(true);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Sem conexão" })).toBeVisible();
    await page.context().setOffline(false);
  });

  test("installation offered while More is closed remains available in the menu", async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto("/financeiro");
    const more = page.getByRole("button", { name: "Mais", exact: true });
    await more.click();
    await more.click();
    await expect(page.getByRole("button", { name: "Instalar aplicativo" })).toBeHidden();
    await page.evaluate(() => {
      const event = new Event("beforeinstallprompt", { cancelable: true });
      Object.assign(event, {
        prompt: async () => { document.documentElement.dataset.installPrompted = "true"; },
        userChoice: Promise.resolve({ outcome: "accepted" }),
      });
      window.dispatchEvent(event);
    });
    await more.click();
    await page.getByRole("group", { name: "Mais opções" }).getByRole("button", { name: "Instalar aplicativo" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-install-prompted", "true");
    await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
    await expect(page.getByRole("button", { name: "Instalar aplicativo" })).toBeHidden();
  });

  test("iPhone installation guidance is available in More and can be dismissed", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "userAgent", { value: "iPhone" }));
    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto("/financeiro");
    await page.getByRole("button", { name: "Mais", exact: true }).click();
    await page.getByRole("button", { name: "Instalar aplicativo" }).click();
    await expect(page.getByText("No iPhone, abra no Safari", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Fechar orientação de instalação" }).click();
    await expect(page.getByText("No iPhone, abra no Safari", { exact: false })).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("group", { name: "Mais opções" })).toBeHidden();
  });

  test("installed standalone app does not offer installation in More", async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto("/financeiro");
    await page.getByRole("button", { name: "Mais", exact: true }).click();
    await expect(page.getByRole("group", { name: "Mais opções" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Instalar aplicativo" })).toBeHidden();
  });

  test("expired finance access returns to finance after login", async ({ browser, page }) => {
    const anonymous = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const response = await anonymous.request.get("/financeiro", { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toContain("/login?next=%2Ffinanceiro");
    await anonymous.close();
    await page.goto("/login?next=%2Ffinanceiro");
    await expect(page).toHaveURL(/\/financeiro/);
  });
});
