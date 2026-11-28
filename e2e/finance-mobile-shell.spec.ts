import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test.beforeEach(() => {
  test.skip(
    !process.env.E2E_STORAGE_STATE || !process.env.E2E_FINANCE_FIXTURE,
    "Requires authenticated local financial fixture",
  );
});

function fixture(): { unitId: string; headquartersId: string } {
  return JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
}

for (const width of [320, 390]) {
  test(`mobile finance navigation works at ${width}px`, async ({ page }) => {
    const { unitId } = fixture();
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`/financeiro?unidade=${unitId}&mes=2026-10`);

    const mobile = page.getByRole("navigation", {
      name: "Navegação financeira mobile",
    });
    await expect(mobile).toBeVisible();
    const active = mobile.locator('.finance-mobile-navigation-row [aria-current="page"]');
    await expect(active).toHaveAccessibleName("Início");
    await expect(active).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(active).toHaveCSS("color", "rgb(8, 127, 91)");
    for (const label of ["Início", "Lançamentos", "Relatórios", "Mais"])
      await expect(mobile.getByText(label, { exact: true })).toBeVisible();
    await expect(page.locator(".finance-sidebar")).toHaveCount(1);
    await expect(page.locator(".finance-sidebar")).toBeHidden();
    await expect(page.getByLabel("Período", { exact: true })).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width + 1);

    await mobile.getByRole("button", { name: "Mais" }).click();
    await expect(page.getByRole("link", { name: "Caixas e contas" })).toBeVisible();
    await expect(mobile.getByRole("link", { name: "Configurações" })).toHaveCount(0);
    await expect(mobile.getByRole("link", { name: "Contabilidade" })).toHaveCount(0);
    await expect(mobile.getByRole("link", { name: "Caixas e contas" })).toHaveCSS("gap", "12px");
    await expect(mobile.getByRole("group", { name: "Mais opções" }).getByRole("link", { name: "Relatórios" })).toHaveCount(0);
    await mobile.getByRole("link", { name: "Relatórios" }).click();
    await expect(page.getByText("Confira cada entrada e saída", { exact: true })).toBeVisible();
    await expect(page.getByText(/PDF em A4, pronto para conferir|Selecione o modelo e gere o relatório/)).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp("/financeiro/relatorios\\?unidade=" + unitId + "&mes=2026-10"));
  });
}

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`a entrada pelo Administrativo ocupa a tela com a prévia da Visão Geral a ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const hold = Promise.withResolvers<void>();
    await page.route(url => url.pathname === "/financeiro", async route => {
      const headers = route.request().headers();
      if (headers.rsc && !headers["next-router-prefetch"]) await hold.promise;
      await route.continue();
    });
    try {
      // Next can use the prefetched shell while the authenticated response is pending.
      const shellResponse = page.waitForResponse(response =>
        new URL(response.url()).pathname === "/financeiro" &&
        response.request().headers()["next-router-prefetch"] === "3");
      await page.goto("/");
      if (viewport.width < 761) await page.getByRole("button", { name: "Abrir menu" }).click();
      const link = page.getByRole("link", { name: "Financeiro", exact: true });
      await link.hover();
      await shellResponse;
      await link.click();
      const frame = page.locator("[data-finance-entry]");
      const overview = frame.getByRole("status", { name: "Carregando Visão geral" });
      await expect(overview).toBeVisible();
      expect(await frame.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
      await expect(frame.getByRole("button")).toHaveCount(0);
      const rows = overview.locator(":scope > div > div");
      await expect(rows.first().locator(":scope > div")).toHaveCount(3);
      const last = (await rows.last().boundingBox())!;
      expect(last.y + last.height).toBeGreaterThan(viewport.height * 0.85);
      expect(await frame.evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    } finally {
      hold.resolve();
    }
    await expect(page.locator(".finance-overview")).toBeVisible();
    await expect(page.locator("[data-finance-entry]")).toHaveCount(0);
  });
}

test("desktop keeps the financial sidebar", async ({ page }) => {
  const { unitId } = fixture();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/financeiro?unidade=${unitId}&mes=2026-10`);
  await expect(page.getByRole("complementary")).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Navegação financeira mobile" }),
  ).toBeHidden();
});

test.describe("read only congregation", () => {
  test.use({ storageState: "tmp/finance-observer-session.json" });

  test("hides attendance and write actions", async ({ page }) => {
    const { unitId } = fixture();
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(`/financeiro?unidade=${unitId}&mes=2026-10`);
    const mobile = page.getByRole("navigation", {
      name: "Navegação financeira mobile",
    });
    await expect(mobile).toBeVisible();
    await expect(mobile.getByText("Atendimento", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Entrada", exact: true })).toHaveCount(0);
  });
});

test.describe("pending menu navigation", () => {
  test.use({ serviceWorkers: "block" });
  for (const [screen, slug, panelSelector] of [
    ["Lançamentos", "lancamentos", ".finance-transactions-list"],
    ["Caixas e contas", "caixas", ".finance-cashbox"],
  ]) {
    test(`o skeleton de ${screen} acompanha a geometria da tela`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      const hold = Promise.withResolvers<void>();
      await page.route(url => url.pathname === "/financeiro/" + slug, async route => {
        await hold.promise;
        await route.continue();
      });
      const main = page.getByRole("main");
      const panel = main.locator(panelSelector).first();
      let pendingBounds;
      try {
        await page.goto(`/financeiro?unidade=${fixture().headquartersId}&mes=2026-10`);
        const nav = page.getByRole("navigation", { name: "Navegação financeira mobile" });
        if (slug === "caixas") await nav.getByRole("button", { name: "Mais" }).click();
        await nav.getByRole("link", { name: screen }).click();
        const skeleton = main.getByRole("status", { name: `Carregando ${screen}` });
        await expect(skeleton.locator(panelSelector).first()).toBeVisible();
        await expect(skeleton.getByRole("button")).toHaveCount(0);
        if (slug === "lancamentos") {
          await expect(skeleton.locator(".finance-transaction-actions > div")).toHaveCount(3);
          await expect(skeleton.locator(".finance-mobile-nature")).toHaveCSS("margin-top", "12px");
        } else {
          await expect(skeleton.locator(".finance-cashbox-actions").first().locator("i")).toHaveCount(2);
        }
        pendingBounds = (await panel.boundingBox())!;
      } finally {
        hold.resolve();
      }
      await expect(main.locator("[data-finance-screen]")).toHaveCount(0);
      await expect(panel).toBeVisible();
      const actual = (await panel.boundingBox())!;
      expect(actual.x).toBeCloseTo(pendingBounds.x, 0);
      expect(actual.width).toBeCloseTo(pendingBounds.width, 0);
      expect(Math.abs(actual.y - pendingBounds.y)).toBeLessThanOrEqual(4);
      if (slug === "caixas") expect(Math.abs(actual.height - pendingBounds.height)).toBeLessThanOrEqual(20);
    });
  }
  test("selects the destination and shows its skeleton before the response", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    const hold = Promise.withResolvers<void>();
    await page.route(url => url.pathname === "/financeiro/relatorios", async route => {
      await hold.promise;
      await route.continue();
    });
    try {
      await page.goto(`/financeiro?unidade=${fixture().unitId}&mes=2026-10`);
      const nav = page.getByRole("navigation", { name: "Navegação financeira mobile" });
      const reports = nav.getByRole("link", { name: "Relatórios" });
      await reports.click();
      await expect(reports).toHaveAttribute("aria-current", "page");
      await expect(nav.getByRole("link", { name: "Início" })).not.toHaveAttribute("aria-current", "page");
      await expect(page.getByRole("main").getByRole("status", { name: "Carregando Relatórios" })).toBeInViewport();
      await expect(page.getByText("SALDO FINAL", { exact: true })).toBeHidden();
      await expect(page.locator(".finance-progress")).toHaveCount(0);
    } finally {
      hold.resolve();
    }
    await expect(page.getByText("Confira cada entrada e saída", { exact: true })).toBeVisible();
  });
});
