import { expect, test, type Page } from "@playwright/test";

const manifest = 'link[rel="manifest"]';
const appleIcon = 'link[rel="apple-touch-icon"]';
const startup = 'link[rel="apple-touch-startup-image"]';
const installationDisabled = process.env.EKLESIAS_PWA_ENABLED === "false";
const iphone = "/identidade/v1-1/eklesias/iphone/apple-touch-icon.png";

test.describe("acesso sem sessão", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("serve os ícones e manifestos de cada aplicativo diretamente", async ({ request }) => {
    for (const [app, path] of [["eklesias", "/"], ["financeiro", "/financeiro"]]) {
      const response = await request.get(`/${app}.webmanifest`, { maxRedirects: 0 });
      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toContain("application/manifest+json");
      const data = await response.json();
      expect(data).toMatchObject({ id: path, start_url: path, scope: "/", display: "standalone" });
      for (const { src } of data.icons) {
        const icon = await request.get(src, { maxRedirects: 0 });
        expect(icon.status()).toBe(200);
        expect(icon.headers()["content-type"]).toContain("image/png");
      }
    }
  });

  test("o login compartilhado preserva o destino sem oferecer outra instalação", async ({ page }) => {
    for (const path of ["/", "/financeiro", "/financeiro/lancamentos"]) {
      await page.goto(path);
      await expect(page).toHaveTitle("Eklesias - Gestão de Igrejas");
      await expect(page).toHaveURL(url => url.pathname === "/login" && url.searchParams.get("next") === path);
      await expect(page.locator([manifest, appleIcon, startup].join(","))).toHaveCount(0);
    }
  });
});

async function expectInstallation(page: Page, area: "Eklesias" | "Financeiro") {
  const finance = area === "Financeiro";
  if (!finance && installationDisabled) {
    await expect(page.locator([manifest, appleIcon, startup].join(","))).toHaveCount(0);
    await expect(page.locator('link[rel="icon"]')).toHaveCount(3);
    await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "Eklesias");
    return;
  }
  await expect(page.locator(manifest)).toHaveCount(1);
  await expect(page.locator(manifest)).toHaveAttribute("href", `/${area.toLowerCase()}.webmanifest`);
  await expect(page.locator(appleIcon)).toHaveAttribute("href", finance ? "/financeiro-apple-icon.png?v=1.1" : iphone);
  await expect(page.locator(appleIcon)).toHaveAttribute("sizes", "180x180");
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", area);
  await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]'))
    .toHaveAttribute("content", finance ? "default" : "black-translucent");
  await expect(page.locator(startup)).toHaveCount(finance ? 0 : 6);
}

test.describe("painel e Financeiro na mesma origem", () => {
  test.skip(!process.env.E2E_STORAGE_STATE, "Requer sessão com acesso ao painel e ao Financeiro.");

  test("usa apenas a abertura em retrato de cada tamanho e mantém os PNGs fora do carregamento web", async ({ page, request }) => {
    const downloads: string[] = [];
    page.on("request", req => {
      if (req.url().includes("/abertura/")) downloads.push(req.url());
    });
    await page.goto("/");
    await expectInstallation(page, "Eklesias");
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
    if (installationDisabled) {
      expect(downloads).toEqual([]);
      return;
    }
    const images = await page.locator(startup).evaluateAll(links =>
      links.map(link => ({ href: link.getAttribute("href"), media: link.getAttribute("media") })));
    for (const [width, height, scale] of [
      [375, 667, 2], [390, 844, 3], [393, 852, 3], [402, 874, 3], [430, 932, 3], [440, 956, 3],
    ]) {
      const href = `/identidade/v1-1/abertura/abertura-${width * scale}x${height * scale}.png`;
      expect(images).toContainEqual({
        href,
        media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${scale}) and (orientation: portrait)`,
      });
      expect((await request.get(href, { maxRedirects: 0 })).status()).toBe(200);
    }
    expect((await request.get(iphone, { maxRedirects: 0 })).status()).toBe(200);
    expect(downloads).toEqual([]);
  });

  test("a primeira navegação rápida não deixa metadados do painel no Financeiro", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Membros", exact: true }).click();
    await expect(page).toHaveTitle("Membros | Eklesias");
    await expectInstallation(page, "Eklesias");
    await page.getByRole("link", { name: "Financeiro", exact: true }).click();
    await expectInstallation(page, "Financeiro");
    await expect(page.locator('link[rel="icon"]')).toHaveCount(4);
  });

  for (const mobile of [false, true]) {
    test(`alterna as marcas sem duplicar o manifesto em ${mobile ? "celular" : "desktop"}`, async ({ page }) => {
      if (mobile) await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(mobile ? "/financeiro" : "/");
      const panel = async () => {
        await expectInstallation(page, "Eklesias");
        await page.getByRole("link", { name: "Financeiro", exact: true }).click();
        await expectInstallation(page, "Financeiro");
      };
      const finance = async () => {
        await expectInstallation(page, "Financeiro");
        if (mobile) await page.getByRole("button", { name: "Mais", exact: true }).click();
        await page.getByRole("link", { name: "Voltar ao sistema" }).click();
        await expectInstallation(page, "Eklesias");
      };
      for (const visit of mobile ? [finance, panel] : [panel, finance]) await visit();
    });
  }
});
