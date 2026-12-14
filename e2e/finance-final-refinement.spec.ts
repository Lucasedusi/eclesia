import { devices, expect, test, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

test.use({ serviceWorkers: "block" });
test.beforeEach(() => {
  test.skip(!process.env.E2E_STORAGE_STATE || !process.env.E2E_FINANCE_FIXTURE,
    "Requires authenticated local financial fixture");
});
const fixture = () => JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
const location = (screen: string) =>
  `/financeiro/${screen}?unidade=${fixture().headquartersId}&mes=2026-10`;

async function within(container: Locator, element: Locator) {
  const parent = (await container.boundingBox())!;
  const child = (await element.boundingBox())!;
  expect(child.x).toBeGreaterThanOrEqual(parent.x);
  expect(child.x + child.width).toBeLessThanOrEqual(parent.x + parent.width + 1);
}

async function dirtyRules(page: Page) {
  await page.goto(location("configuracoes"));
  await page.getByRole("button", {name: "Regras do demonstrativo"}).click();
  await page.getByLabel("Descrição do item", {exact:true}).first().fill("");
}

for (const width of [320, 390]) {
  test.describe(`mobile final refinement ${width}px`, () => {
    test.use({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true });

    test("unsaved actions fit, preserve editing, validate saving and allow discard", async ({ page }) => {
      // The editor is desktop-only. Narrow an existing desktop draft.
      await page.setViewportSize({ width: 1280, height: 844 });
      await dirtyRules(page);
      const input = page.getByLabel("Descrição do item", { exact: true }).first();
      await page.setViewportSize({ width, height: 844 });
      const notice = page.getByText("Acesse pelo computador para alterar as configurações financeiras.", { exact: true });
      await expect(notice).toBeVisible();
      await expect(input).toBeHidden();
      const nav = page.getByRole("navigation", { name: "Navegação financeira mobile" });
      await nav.getByRole("link", { name: "Lançamentos", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Há alterações não salvas" });
      await expect(dialog).toBeVisible();
      for (const name of ["Editar", "Descartar", "Salvar"]) {
        const button = dialog.getByRole("button", { name, exact: true });
        await expect(button).toBeVisible();
        await within(dialog, button);
        const icon = (await button.locator("svg").boundingBox())!;
        const label = (await button.locator(".finance-mobile-only").last().boundingBox())!;
        expect(icon.y + icon.height).toBeLessThanOrEqual(label.y);
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      await dialog.screenshot({ path: test.info().outputPath("unsaved-actions.png") });
      await expect(dialog.getByRole("button", { name: "Salvar", exact: true })).toBeDisabled();
      await dialog.getByRole("button", { name: "Editar", exact: true }).click();
      await page.setViewportSize({ width: 1280, height: 844 });
      await expect(input).toBeVisible();
      await expect(input).toHaveValue("");
      await page.getByRole("navigation", { name: "Navegação financeira", exact: true })
        .getByRole("link", { name: "Lançamentos", exact: true }).click();
      await dialog.getByRole("button", { name: "Salvar e continuar", exact: true }).click();
      await expect(dialog).toBeVisible();
      await expect(page).toHaveURL(/\/configuracoes/);
      await page.setViewportSize({ width, height: 844 });
      await dialog.getByRole("button", { name: "Descartar", exact: true }).click();
      await expect(page).toHaveURL(/\/lancamentos/);
      await expect(dialog).toBeHidden();
    });

    test("report waiting page uses phone viewport and centers its content", async ({ page }) => {
      await page.goto(location("relatorios"));
      let release!: () => void;
      const held = new Promise<void>((resolve) => { release = resolve; });
      await page.route("**/api/finance/reports/pdf", async (route) => {
        await held;
        await route.fulfill({ status: 500, contentType: "application/json", body: '{"message":"Teste de recuperação"}' });
      });
      const opening = page.waitForEvent("popup");
      await page.getByRole("button", { name: "Gerar relatório", exact: true }).click();
      const popup = await opening;
      try {
        await expect(popup.locator('meta[name="viewport"]')).toHaveAttribute("content", "width=device-width, initial-scale=1");
        const box = (await popup.getByRole("status").boundingBox())!;
        const viewport = await popup.evaluate(() => ({ width: innerWidth, height: innerHeight, scroll: document.documentElement.scrollWidth }));
        expect(viewport.width).toBe(width);
        expect(viewport.scroll).toBeLessThanOrEqual(width);
        expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(2);
        expect(Math.abs(box.y + box.height / 2 - viewport.height / 2)).toBeLessThan(2);
        await expect(popup.getByRole("heading", { name: "Preparando relatório…" })).toBeVisible();
        await popup.screenshot({ path: test.info().outputPath("report-waiting.png") });
      } finally {
        release();
      }
      await expect.poll(() => popup.isClosed()).toBe(true);
      await expect(page.getByRole("button", { name: "Gerar relatório", exact: true })).toBeEnabled();
    });
  });
}

test("a rule draft survives narrowing but does not persist on reload or reach a phone", async ({ page, browser }) => {
  const settings = location("configuracoes");
  await page.setViewportSize({ width: 1280, height: 844 });
  await dirtyRules(page);
  const input = page.getByLabel("Descrição do item", { exact: true }).first();
  const note = "Rascunho local de teste";
  await input.fill(note);
  await page.setViewportSize({ width: 760, height: 844 });
  await expect(page.getByRole("button", { name: "Voltar à visão geral" })).toBeVisible();
  await expect(input).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 844 });
  await expect(input).toHaveValue(note);
  expect(await page.evaluate(text =>
    [localStorage, sessionStorage].some(store => Object.values(store).some(value => value.includes(text))),
    note,
  )).toBe(false);
  await page.reload();
  await page.getByRole("button", { name: "Regras do demonstrativo" }).click();
  await expect(input).toBeVisible();
  await expect(input).not.toHaveValue(note);

  const phone = await browser.newContext({
    ...devices["iPhone 13 landscape"], baseURL: process.env.E2E_BASE_URL,
    storageState: process.env.E2E_STORAGE_STATE,
  });
  try {
    const narrow = await phone.newPage();
    await narrow.goto(settings);
    await expect(narrow.getByRole("main").getByText("Acesse pelo computador para alterar as configurações financeiras.")).toBeVisible();
    await expect(narrow.getByRole("button", { name: "Regras do demonstrativo" })).toHaveCount(0);
    await expect(narrow.locator(".finance-settings-tabs")).toHaveCount(0);
  } finally {
    await phone.close();
  }
});

test("desktop review panels are highlighted and unsaved rules prompt before changing month", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(location("lancamentos"));
  for (const direction of ["entrada", "saída"]) {
    await page.getByRole("button", { name: `Nova ${direction}`, exact: true }).click();
    const dialog = page.getByRole("dialog", { name: `Nova ${direction}` });
    await expect(dialog.getByRole("region", { name: "Conferência do lançamento" })).toHaveCSS("background-color", "rgb(244, 248, 245)");
    await dialog.getByRole("region", { name: "Conferência do lançamento" })
      .screenshot({ path: test.info().outputPath(`review-${direction}.png`) });
    await dialog.getByRole("button", { name: "Fechar modal" }).click();
  }
  await dirtyRules(page);
  await page.getByLabel("Período", { exact: true }).fill("2026-09");
  const dialog = page.getByRole("dialog", { name: "Há alterações não salvas" });
  await expect(dialog.getByRole("button", { name: "Continuar editando", exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Salvar e continuar", exact: true })).toBeVisible();
});

test("saving the draft precedes selection and loading of the destination", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 844 });
  await dirtyRules(page);
  const name = `Regra de teste ${Date.now()}`;
  await page.getByLabel("Descrição do item", {exact:true}).first().fill(name);
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/financeiro/lancamentos?**", async (route) => {
    await held;
    await route.continue();
  });
  const target = page.getByRole("navigation", { name: "Navegação financeira", exact: true })
    .getByRole("link", { name: "Lançamentos", exact: true });
  await target.click();
  const dialog = page.getByRole("dialog", { name: "Há alterações não salvas" });
  try {
    await expect(target).not.toHaveAttribute("aria-current", "page");
    await dialog.getByRole("button", { name: "Salvar e continuar", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(target).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("status", { name: "Carregando Lançamentos" })).toBeVisible();
  } finally {
    release();
  }
  await expect(page).toHaveURL(/\/lancamentos/);
  await page.goto(location("configuracoes"));
  await page.getByRole("button", {name: "Regras do demonstrativo"}).click();
  await expect(page.getByLabel("Descrição do item", {exact:true}).first()).toHaveValue(name);
});
