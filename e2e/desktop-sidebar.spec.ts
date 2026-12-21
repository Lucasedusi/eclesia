import { expect, test } from "@playwright/test";

test.skip(!process.env.E2E_STORAGE_STATE, "Requer uma sessão autenticada local.");

for (const collapsed of [true, false]) {
  test(`Membros abre com o menu ${collapsed ? "recolhido" : "expandido"} antes da hidratação`, async ({ page }) => {
    if (collapsed) {
      await page.addInitScript(() => {
        const key = "eclesias-sidebar-collapsed";
        if (localStorage.getItem(key) === null) localStorage.setItem(key, "true");
      });
    }
    const width = collapsed ? 96 : 310;
    const sidebar = page.locator("[data-admin-shell] aside:visible");
    const main = page.locator("[data-admin-shell] main:visible").first();
    const memberLink = sidebar.getByRole("link", { name: "Membros", exact: true });
    const symbol = sidebar.locator('img[src$="/eklesias-b3-branco.svg"]');
    const checkAlignment = async () => {
      const logo = (await symbol.boundingBox())!;
      const icon = (await memberLink.locator("svg").first().boundingBox())!;
      expect(logo.x + logo.width / 2).toBeCloseTo(icon.x + icon.width / 2, 0);
    };
    const gate = Promise.withResolvers<void>();
    await page.route("**/_next/static/**/*.js*", async route => {
      await gate.promise;
      await route.continue();
    });
    try {
      await page.goto("/membros", { waitUntil: "commit" });
      await expect(memberLink).toBeVisible();
      expect((await sidebar.boundingBox())?.width).toBe(width);
      expect((await main.boundingBox())?.x).toBe(width);
      if (collapsed) await checkAlignment();
    } finally {
      gate.resolve();
    }
    const toggle = page.getByRole("button", { name: collapsed ? "Expandir sidebar" : "Recolher sidebar" });
    await expect(toggle).toBeVisible();
    await expect(sidebar).toHaveCSS("width", `${width}px`);
    await toggle.click();
    const nextWidth = collapsed ? 310 : 96;
    await expect(sidebar).toHaveCSS("width", `${nextWidth}px`);
    if (!collapsed) {
      await checkAlignment();
      const logo = (await symbol.boundingBox())!;
      const expand = (await sidebar.getByRole("button", { name: "Expandir sidebar" }).boundingBox())!;
      expect(expand.x).toBeGreaterThanOrEqual(logo.x + logo.width);
    }
    await page.reload();
    await expect(sidebar).toHaveCSS("width", `${nextWidth}px`);
    expect((await main.boundingBox())?.x).toBe(nextWidth);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(sidebar).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Navegação inferior" })).toBeVisible();
  });
}
