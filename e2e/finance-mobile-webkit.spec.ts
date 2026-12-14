import { devices, expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test.skip(!process.env.E2E_FINANCE_FIXTURE || !process.env.E2E_STORAGE_STATE, "Requer a sessão financeira local.");
test.use({ ...devices["iPhone 13"], browserName: "webkit" });

test("mantém o período em uma linha e restringe os links diretos", async ({ page }) => {
  const { headquartersId } = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
  const query = `?unidade=${headquartersId}&mes=2026-11`;
  for (const width of [320, 375, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    for (const range of ["", "&dateFrom=2026-12-31&dateTo=2027-01-02"]) {
      await page.goto("/financeiro/lancamentos" + query + range);
      const period = page.locator(".finance-period-trigger");
      const label = period.locator("span");
      await expect(period).toHaveCSS("height", "48px");
      expect(await label.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      await expect(label).toHaveCSS("white-space", "nowrap");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }
  await page.setViewportSize({ width: 320, height: 740 });
  await page.locator(".finance-period-trigger").click();
  const dialog = page.getByRole("dialog", { name: "Período dos lançamentos" });
  for (const mode of ["Mês", "Personalizado"]) {
    await dialog.getByRole("button", { name: mode, exact: true }).click();
    const apply = dialog.getByRole("button", { name: "Aplicar", exact: true });
    const button = (await apply.boundingBox())!;
    const footer = (await apply.locator("..").boundingBox())!;
    expect(button.x).toBeCloseTo(footer.x, 0);
    expect(button.width).toBeCloseTo(footer.width, 0);
  }
  await page.goto("/financeiro" + query);
  const month = page.getByLabel("Período", { exact: true });
  await expect(month).toHaveCSS("height", "48px");
  await expect(month).toHaveCSS("font-size", "16px");
  await expect(page.getByRole("link", { name: "Fluxo de caixa diário" })).toHaveCount(0);
  // A phone in landscape still receives the desktop-only notice.
  await page.setViewportSize({ width: 844, height: 390 });
  for (const route of ["fluxo-de-caixa", "configuracoes", "contabilidade"]) {
    await page.goto("/financeiro/" + route + query);
    await expect(page.getByText(/Acesse pelo computador/)).toBeVisible();
    await expect(page.getByRole("link", { name: "Configurações", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Contabilidade", exact: true })).toHaveCount(0);
  }
});

test.describe("transição do menu com os dados em trânsito", () => {
  test.use({ serviceWorkers: "block" });

  for (const [source, destination, item, screen, suffix = ""] of [
    ["", "/lancamentos", "Lançamentos", "Lançamentos"],
    ["/lancamentos", "/relatorios", "Relatórios", "Relatórios"],
    ["/relatorios", "", "Início", "Visão geral"],
    ["/lancamentos", "", "Início", "Visão geral", " a partir de Lançamentos"],
  ]) {
    test(`mantém o cabeçalho ao abrir ${screen}${suffix}`, async ({ page }) => {
      const { headquartersId } = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
      const query = `?unidade=${headquartersId}&mes=2026-10`;
      const target = "/financeiro" + destination;
      const hold = Promise.withResolvers<void>();
      await page.route(url => url.pathname === target, async route => {
        await hold.promise;
        await route.continue();
      });
      const header = page.locator(".finance-topbar");
      const geometry = () => header.evaluate(el =>
        [...el.querySelectorAll(".finance-context select, .finance-context input[placeholder], .finance-period-trigger")].map(field => {
          const rect = field.getBoundingClientRect();
          return [rect.x, rect.top - el.getBoundingClientRect().top, rect.width, rect.height];
        }));
      const period = header.locator('input[placeholder], .finance-period-trigger span');
      const readPeriod = () => period.evaluate(el => el instanceof HTMLInputElement ? el.value : el.textContent);
      const nav = page.getByRole("navigation", { name: "Navegação financeira mobile" });
      const active = nav.getByRole("link", { name: item });
      const main = page.getByRole("main");
      try {
        await page.goto("/financeiro" + source + query);
        await expect(period).toBeVisible();
        await expect(main.locator("[data-finance-screen]")).toHaveCount(0);
        await expect.poll(readPeriod).toBe("10/2026");
        await page.evaluate(() => document.fonts.ready);
        const before = await geometry();
        expect(before).toHaveLength(2);
        const frames = await header.evaluateHandle((originalHeader, screen) => {
          const themeColors = () => Array.from(document.head.querySelectorAll('meta[name="theme-color"]'), meta => meta.getAttribute("content")).join(", ");
          const expectedColor = "#0B3D32";
          const issues = new Set<string>();
          function checkColor() {
            const colors = themeColors();
            if (colors !== expectedColor) issues.add(`theme-color: ${colors || "ausente"} em ${location.pathname}`);
          }
          const headChanges = new MutationObserver(checkColor);
          headChanges.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ["name", "content"] });
          let sawDestination = false;
          let frame = 0;
          function sample() {
            const main = document.querySelector(".finance-main");
            const skeleton = main?.querySelector("[data-finance-screen]");
            if (skeleton?.getAttribute("data-finance-screen") === screen) sawDestination = true;
            checkColor();
            if (sawDestination) {
              if (document.querySelector(".finance-topbar") !== originalHeader) issues.add("cabeçalho remontado");
              if (!main || main.getBoundingClientRect().height === 0) issues.add("conteúdo vazio");
              if (main?.querySelector(".finance-skeleton") || (skeleton && skeleton.getAttribute("data-finance-screen") !== screen)) {
                issues.add("skeleton intermediário");
              }
            }
            frame = requestAnimationFrame(sample);
          }
          sample();
          return () => {
            cancelAnimationFrame(frame);
            checkColor();
            headChanges.disconnect();
            return { sawDestination, issues: [...issues] };
          };
        }, screen);
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await active.tap();
        await expect(active).toHaveCSS("color", "rgb(8, 127, 91)");
        await expect(main.getByRole("status", { name: "Carregando " + screen })).toBeInViewport();
        await expect(main).toHaveText("");
        await expect(page.locator(".finance-progress")).toHaveCount(0);
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
        expect(await geometry()).toEqual(before);
        expect(await readPeriod()).toBe("10/2026");
        hold.resolve();
        await expect(page).toHaveURL(new RegExp(target + "\\?"));
        await expect(main.locator("[data-finance-screen]")).toHaveCount(0);
        expect(await frames.evaluate(stop => stop())).toEqual({ sawDestination: true, issues: [] });
        expect(await geometry()).toEqual(before);
      } finally {
        hold.resolve();
      }
    });
  }
});

test("aplica a cor somente enquanto o Financeiro está aberto", async ({ page }) => {
  const { headquartersId } = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
  await page.goto(`/financeiro?unidade=${headquartersId}&mes=2026-10`);
  const color = page.locator('head meta[name="theme-color"]');
  await expect(color).toHaveAttribute("content", "#0B3D32");
  const header = page.locator(".finance-topbar");
  await expect(header.getByLabel("Período", { exact: true })).toBeVisible();
  await expect(header).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(page.getByLabel("Menu do perfil")).toHaveCount(0);
  const nav = page.getByRole("navigation", { name: "Navegação financeira mobile" });
  await nav.getByRole("button", { name: "Mais" }).tap();
  await nav.getByRole("link", { name: "Voltar ao sistema" }).tap();
  await expect(page).not.toHaveURL(/\/financeiro/);
  await expect(page.locator('head meta[name="theme-color"][media="(max-width: 1023px)"]')).toHaveAttribute("content", "#354B8E");
  await expect(page.getByRole("banner").getByLabel("Menu do perfil")).toBeVisible();
  await page.goBack();
  await expect(nav).toBeVisible();
  await expect(color).toHaveAttribute("content", "#0B3D32");
});

test.describe("detalhes do lançamento", () => {
  test.use({ serviceWorkers: "block" });

  test("fechar durante a consulta preserva a lista e ignora a resposta do item anterior", async ({ page }) => {
    const { headquartersId } = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(`/financeiro/lancamentos?unidade=${headquartersId}&mes=2026-10`);
    const cards = page.locator("button.finance-mobile-transaction-card");
    const first = cards.filter({ hasText: "Oferta de culto" }).first();
    const next = cards.filter({ hasText: "Oferta de missões" }).first();
    const dialog = page.getByRole("dialog", { name: "Detalhes do lançamento" });
    const pending = Promise.withResolvers<void>();
    let firstRequest = true;
    await page.route("**/financeiro/lancamentos?**", async route => {
      if (firstRequest && route.request().method() === "POST") {
        firstRequest = false;
        await pending.promise;
      }
      await route.continue();
    });
    try {
      // Center the actual tap target beyond the sticky header and navigation.
      await first.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await expect(first).toBeInViewport({ ratio: 1 });
      const scroll = await page.evaluate(() => window.scrollY);
      await first.tap();
      await expect(dialog.getByText("Oferta de culto", { exact: true })).toBeVisible();
      await dialog.getByRole("button", { name: "Fechar modal" }).tap();
      await expect(dialog).toHaveCount(0);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scroll);
      await next.tap();
      await expect(dialog.getByText("Oferta de missões", { exact: true })).toBeVisible();
    } finally {
      pending.resolve();
    }
    const correct = dialog.getByRole("button", { name: "Corrigir lançamento" });
    await expect(correct).toBeVisible();
    await expect(dialog.getByText("Oferta de culto", { exact: true })).toHaveCount(0);
    await expect(dialog.getByText("Oferta de missões", { exact: true })).toBeVisible();
    await expect(correct.locator("..").getByRole("button")).toHaveCount(1);
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await correct.tap();
    await expect(page.getByRole("dialog", { name: "Detalhes do lançamento" })).toHaveCount(0);
    await expect(page.getByRole("dialog", { name: "Corrigir lançamento" })).toBeVisible();
  });
});
