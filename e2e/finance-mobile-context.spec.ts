import { expect, test, type Page, type Locator } from "@playwright/test";
import { readFileSync } from "node:fs";
import { seedLegacyGroup } from "./finance-legacy-group";

test.use({ serviceWorkers: "block", viewport: { width: 390, height: 844 }, hasTouch: true });
test.beforeEach(() => {
  test.skip(!process.env.E2E_STORAGE_STATE || !process.env.E2E_FINANCE_FIXTURE ||
    !/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.E2E_BASE_URL ?? ""), "Local finance fixture required");
});
function fixture() {
  return JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
}
const list = () => "/financeiro/lancamentos?unidade=" + fixture().unitId + "&mes=2026-10";
const button = (root: Page | Locator, name: string) => root.getByRole("button", { name, exact: true });

async function pick(root: Locator, label: string, option: string) {
  await root.getByLabel(label, { exact: true }).and(root.locator("select")).tap();
  const choices = root.getByRole("listbox", { name: label });
  await expect(choices).toBeFocused();
  await choices.getByRole("option", { name: option, exact: true }).tap();
  await expect(choices).toHaveCount(0);
}

test("header changes only on selection, preserves month and requires no keyboard", async ({ page }) => {
  await page.goto(list());
  const unit = page.getByRole("banner").getByRole("combobox", { name: "Congregação", exact: true });
  const panel = page.getByRole("dialog", { name: "Selecionar congregação" });
  await unit.tap();
  await expect(panel.getByRole("listbox")).toBeFocused();
  await expect(panel.getByRole("option", { selected: true })).toBeInViewport();
  const search = panel.getByRole("searchbox");
  await search.fill("38 teste");
  await expect(panel.getByRole("option")).toHaveCount(1);
  await page.goBack();
  await expect(panel).toHaveCount(0);
  await expect(unit).toBeFocused();
  await expect(page).toHaveURL(list());
  await unit.tap();
  await panel.getByRole("option", { selected: true }).tap();
  await expect(panel).toHaveCount(0);
  await expect(unit).toBeFocused();
  await expect(page).toHaveURL(list());
  await unit.tap();
  await page.setViewportSize({ width: 820, height: 390 });
  await search.fill("sede");
  await panel.getByRole("option", { name: /Sede/ }).tap();
  await expect(page).toHaveURL(new RegExp("unidade=" + fixture().headquartersId + "&mes=2026-10"));
  await expect(panel).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(list());
});

test("one authorized unit stays read-only", async ({ browser }) => {
  const context = await browser.newContext({ storageState: "tmp/finance-treasurer-session.json",
    viewport: { width: 360, height: 720 }, serviceWorkers: "block" });
  try {
    const page = await context.newPage();
    await page.goto(list());
    await expect(page.getByRole("banner").locator(".finance-single-unit")).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Congregação" })).toHaveCount(0);
  } finally { await context.close(); }
});

test("a slow movement change settles before the next full-screen selector opens", async ({ page }) => {
  await page.goto(list());
  const hold = Promise.withResolvers<void>();
  await page.route(url => url.searchParams.get("direction") === "EXPENSE", async route => {
    await hold.promise;
    await route.continue();
  });
  const filters = button(page, "Filtros");
  const unit = page.getByRole("banner").getByRole("combobox", { name: "Congregação", exact: true });
  await button(page.getByRole("group", { name: "Filtrar movimento" }), "Saídas").tap();
  try {
    await expect(page.getByRole("status", { name: "Buscando lançamentos" })).toBeVisible();
    await expect(filters).toBeDisabled();
    await expect(unit).toBeDisabled();
  } finally {
    hold.resolve();
  }
  await expect(unit).toBeEnabled();
  await filters.tap();
  const panel = page.getByRole("dialog", { name: "Filtros" });
  await pick(panel, "Situação", "Cancelados");
  await button(panel, "Aplicar filtros").tap();
  await expect(panel).toHaveCount(0);
  await expect(page).toHaveURL(/status=CANCELLED/);
  await expect(page).toHaveURL(/direction=EXPENSE/);
});

test("filter drafts survive nested Back and only Apply changes the listing", async ({ page }) => {
  const url = list() + "&dateFrom=2026-10-01&dateTo=2026-10-30&direction=INCOME&search=Oferta";
  await page.goto(url);
  const toggle = page.getByRole("button", { name: /^Filtros/ });
  const panel = page.getByRole("dialog", { name: "Filtros" });
  await toggle.tap();
  await expect(panel).toBeVisible();
  await expect(page.locator('select[name="categoryId"]')).toHaveCount(1);
  const requests: string[] = [];
  page.on("request", request => {
    const h = request.headers();
    const target = new URL(request.url());
    if (target.pathname === "/financeiro/lancamentos" && !h["next-router-prefetch"] &&
        (h.rsc || h["next-action"])) requests.push(target.searchParams.get("status") ?? "");
  });
  await pick(panel, "Situação", "Confirmados");
  await pick(panel, "Departamento", "Tesouraria");
  await panel.getByLabel("Categoria", { exact: true }).tap();
  await panel.getByRole("searchbox").fill("culto");
  await page.goBack();
  await expect(panel.getByRole("listbox")).toHaveCount(0);
  await expect(panel.getByLabel("Situação")).toHaveValue("CONFIRMED");
  await pick(panel, "Categoria", "Oferta de culto");
  await expect(page).toHaveURL(url);
  expect(requests).toHaveLength(0);
  await button(panel, "Aplicar filtros").tap();
  await expect(panel).toHaveCount(0);
  await expect(toggle).toHaveAccessibleName(/3 filtros ativos/);
  const query = new URL(page.url()).searchParams;
  expect(Object.fromEntries(query)).toMatchObject({
    status: "CONFIRMED", categoryId: fixture().offeringId, departmentId: fixture().departmentId,
    dateFrom: "2026-10-01", dateTo: "2026-10-30", direction: "INCOME", search: "Oferta",
  });
  expect(query.has("page")).toBe(false);
  // Observe beyond the 120 ms resume debounce. Closing a same-URL history
  // marker must not start another read after the filter results arrive.
  await page.waitForTimeout(400);
  expect(requests).toEqual(["CONFIRMED"]);
  await toggle.tap();
  await button(panel, "Limpar filtros").tap();
  await expect(panel.getByLabel("Situação")).toHaveValue("ALL");
  await page.goBack();
  await expect(panel).toHaveCount(0);
  await expect(toggle).toHaveAccessibleName(/3 filtros ativos/);
  await toggle.tap();
  await expect(panel.getByLabel("Categoria", { exact: true })).toHaveValue(fixture().offeringId);
  await button(panel, "Limpar filtros").tap();
  await button(panel, "Aplicar filtros").tap();
  await expect(toggle).toHaveAccessibleName("Filtros");
  await expect(page).toHaveURL(/search=Oferta/);
  await expect(page).not.toHaveURL(/status=|categoryId=|departmentId=/);
  const afterClear = requests.length;
  await toggle.tap();
  await button(panel, "Aplicar filtros").tap();
  await expect(panel).toHaveCount(0);
  await expect(toggle).toBeFocused();
  await page.waitForTimeout(400);
  expect(afterClear).toBe(2);
  expect(requests).toHaveLength(afterClear);
});

test("attendance corrections start at review and keep common fields locked", async ({ page }) => {
  const name = "Grupo fictício " + Date.now();
  await seedLegacyGroup(name, "2026-10-12");
  await page.goto(list() + "&search=" + encodeURIComponent(name));
  await page.locator(".finance-mobile-transaction-card").first().tap();
  await button(page, "Corrigir lançamento").tap();
  const panel = page.getByRole("dialog", { name: "Corrigir lançamento" });
  await expect(button(panel, "Salvar correção")).toBeVisible();
  await expect(button(panel, "Editar identificação")).toHaveCount(0);
  await expect(panel.getByText(/pertencem ao atendimento e ficam bloqueados/)).toBeVisible();
  await button(panel, "Editar recebimento").tap();
  await expect(panel.getByLabel("Data", { exact: true })).toBeDisabled();
  await expect(panel.getByLabel("Caixa ou conta")).toBeDisabled();
  await expect(panel.getByLabel("Forma de pagamento")).toBeDisabled();
  await expect(panel.getByLabel("Mês de referência", { exact: true })).toBeEnabled();
  await button(panel, "Voltar à conferência").tap();
  await button(panel, "Editar dados da entrada").tap();
  await panel.getByLabel("Valor (R$)").fill("1350");
  await button(panel, "Voltar à conferência").tap();
  await panel.getByLabel("Justificativa da correção").fill("Corrigir valor do item de teste");
  await button(panel, "Salvar correção").tap();
  await expect(panel).toHaveCount(0);
  await expect(page.locator(".finance-mobile-transaction-card")).toHaveCount(2);
  await expect(page.locator(".finance-mobile-transaction-card").filter({ hasText: "13,50" })).toHaveCount(1);
});
