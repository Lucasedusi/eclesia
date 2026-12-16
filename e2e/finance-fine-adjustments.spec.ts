import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test.use({ serviceWorkers: "block" });
test.beforeEach(() => test.skip(!process.env.E2E_STORAGE_STATE || !process.env.E2E_FINANCE_FIXTURE,
  "Requires authenticated local financial fixture"));
function location() {
  const f = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
  return `/financeiro/lancamentos?unidade=${f.headquartersId}&mes=2026-10`;
}

test("mobile resets only advanced filters, keeps nature/search and gives active feedback", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto(location());
  const clear = page.getByRole('button', { name: 'Limpar filtros', exact: true });
  await page.getByRole('button', { name: 'Entradas', exact: true }).click();
  await expect(page).toHaveURL(/direction=INCOME/);
  await expect(clear).toBeHidden();
  await page.getByRole('textbox', { name: 'Buscar', exact: true }).fill('Oferta');
  const clearSearch = page.getByRole('button', { name: 'Limpar busca', exact: true });
  await expect(clearSearch).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.getByRole('button', { name: 'Buscar lançamentos' }).click();
  await expect(page).toHaveURL(/search=Oferta/);
  await expect(clear).toBeHidden();
  const advanced = page.getByRole('button', { name: /^Filtros/ });
  await advanced.click();
  await expect(advanced).toHaveCSS('background-color', 'rgb(229, 244, 236)');
  await page.getByRole('combobox', { name: 'Situação' }).selectOption('CONFIRMED');
  await expect(page).not.toHaveURL(/status=CONFIRMED/);
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(page).toHaveURL(/status=CONFIRMED/);
  await expect(advanced).toHaveAttribute('aria-expanded', 'false');
  await expect(advanced).not.toHaveCSS('background-color', 'rgb(229, 244, 236)');
  await expect(advanced).toHaveAccessibleName(/1 filtro ativo/);
  await expect(clear).toBeVisible();
  await clear.click();
  await expect(page).not.toHaveURL(/status=/);
  await expect(page).toHaveURL(/search=Oferta/);
  await expect(page).toHaveURL(/direction=INCOME/);
  await clearSearch.click();
  await expect(page).not.toHaveURL(/search=/);
  await expect(page).toHaveURL(/direction=INCOME/);
});

test("mobile opens the summary immediately and retries details inside the same dialog", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto(location());
  const card = page.locator('.finance-mobile-transaction-card').first();
  await expect(card).toBeVisible();
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/financeiro/lancamentos?**', async route => {
    if (route.request().method() !== 'POST') return route.continue();
    await gate;
    await route.abort('connectionfailed');
  });
  const category = await card.locator('.finance-mobile-transaction-main strong').innerText();
  const dialog = page.getByRole('dialog', { name: 'Detalhes do lançamento' });
  try {
    await card.click();
    await expect(dialog.getByText(category, { exact: true })).toBeVisible();
    await expect(dialog.getByRole('status', { name: 'Carregando detalhes' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Corrigir lançamento' })).toHaveCount(0);
  } finally {
    release();
  }
  await expect(dialog.getByRole('alert')).toBeVisible();
  await page.unroute('**/financeiro/lancamentos?**');
  await dialog.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(dialog.getByRole('heading', { name: 'Movimentação' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Classificação' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Corrigir lançamento' })).toBeVisible();
  await expect(dialog.locator('.finance-detail-revision')).toBeHidden();
  const history = dialog.locator('details').filter({ hasText: 'Histórico de alterações' });
  await expect(history).not.toHaveAttribute('open', '');
  await history.locator('summary').click();
  await expect(history.locator('.card').getByText(/^Revisão 1 · /)).toBeVisible();
});

for (const width of [320, 1440]) {
  test(`entry review avoids duplicate item amounts and keeps totals at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(location());
    await page.getByRole('button', { name: width < 761 ? 'Entrada' : 'Nova entrada', exact: true }).click();
    const dialog = page.getByRole('dialog');
    const header = dialog.locator('[data-modal-header]');
    await expect(header).toHaveCSS('background-color', 'rgb(240, 247, 233)');
    await expect(header).toHaveCSS('border-bottom-width', '0px');
    await expect(header.locator('h2')).toHaveCSS('color', 'rgb(25, 75, 57)');
    if (width < 761) {
      const f = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
      await dialog.getByRole("combobox", { name: /Identificação/ }).selectOption("COLLECTIVE");
      const next = dialog.getByRole("button", { name: "Continuar", exact: true });
      await next.click();
      await dialog.getByLabel("Caixa ou conta").selectOption(f.boxes[f.headquartersId].cash);
      await next.click();
      await dialog.getByLabel("Valor (R$)").fill("1234");
      await dialog.getByLabel("Categoria", { exact: true }).selectOption(f.offeringId);
      await dialog.getByRole("button", { name: "Conferir", exact: true }).click();
      const review = dialog.getByRole("group", { name: "Conferência do lançamento" });
      await expect(review.getByText(/12,34/)).toHaveCount(1);
      await expect(review.locator("strong").filter({ hasText: /12,34/ })).toBeVisible();
      await review.scrollIntoViewIfNeeded();
      await expect(dialog.locator('[data-modal-header]')).toHaveCSS('border-bottom-style', 'none');
      await expect(dialog.locator('[data-modal-header]')).toHaveCSS('border-bottom-width', '0px');
      await expect(dialog.getByRole('button', { name: 'Salvar e continuar' })).toHaveCount(0);
      for (const name of ['Salvar', 'Salvar e imprimir']) {
        const action = dialog.getByRole('button', { name, exact: true });
        await expect(action.locator('svg')).toBeVisible();
        const rect = (await action.boundingBox())!;
        expect(rect.height).toBeGreaterThanOrEqual(44);
        expect(rect.x).toBeGreaterThanOrEqual(16);
        expect(rect.x + rect.width).toBeLessThanOrEqual(width - 16);
      }
    } else {
      await expect(header.locator('p')).toHaveCSS('color', 'rgba(11, 61, 50, 0.8)');
      await dialog.getByLabel('Valor (R$)').fill('1234');
      const review = dialog.getByRole('region', { name: 'Conferência do lançamento' });
      await expect(review.locator('.finance-entry-review-items')).not.toContainText('12,34');
      await expect(review.locator('.finance-entry-review-total')).toContainText('12,34');
      await expect(dialog.getByText('A confirmação registra o lançamento e atualiza o caixa.', { exact: true })).toBeVisible();
      await expect(dialog.locator('[data-modal-header]')).toHaveCSS('box-shadow', 'none');
    }
    await page.goto(location());
    if (width < 761) await page.locator('.finance-mobile-transaction-card').first().click();
    else await page.locator('.finance-desktop-transactions').getByRole('button').first().click();
    await expect(header).toHaveCSS('background-color', width < 761 ? 'rgb(255, 255, 255)' : 'rgb(240, 247, 233)');
    const history = page.getByRole('dialog').locator('details').filter({ hasText: 'Histórico de alterações' });
    await expect(history).not.toHaveAttribute('open', '');
    await history.locator('summary').click();
    await expect(history.locator('.card').getByText(/^Revisão 1 · /)).toBeVisible();
  });
}

test("mobile period applies inclusive cross-month dates and preserves them through filters", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 852 });
  await page.clock.setFixedTime(new Date('2026-10-02T14:00:00Z'));
  await page.goto(location() + '&page=2');
  await expect(page.getByRole('button', { name: 'Entrada', exact: true })).toBeVisible();
  const unitField = (await page.getByRole('combobox', { name: 'Congregação', exact: true }).boundingBox())!;
  const periodField = (await page.getByRole('button', { name: /^Período:/ }).boundingBox())!;
  expect(periodField.y).toBeGreaterThanOrEqual(unitField.y + unitField.height);
  expect(periodField.width).toBeGreaterThanOrEqual(150);
  await page.getByRole('button', { name: /^Período:/ }).click();
  let dialog = page.getByRole('dialog', { name: 'Período dos lançamentos' });
  await dialog.getByRole('button', { name: 'Personalizado', exact: true }).click();
  await dialog.getByLabel('Data inicial', { exact: true }).fill('29/09/2026');
  await dialog.getByLabel('Data final', { exact: true }).fill('05/10/2026');
  await dialog.getByRole('button', { name: 'Aplicar', exact: true }).click();
  await expect(page).toHaveURL(/dateFrom=2026-09-29/);
  await expect(page).toHaveURL(/dateTo=2026-10-05/);
  await expect(page).not.toHaveURL(/(?:page|transferPage)=/);
  await expect(page.getByRole('button', { name: /^Período:/ })).toContainText('29/09 a 05/10/2026');
  await page.getByRole('button', { name: 'Entradas', exact: true }).click();
  await expect(page).toHaveURL(/direction=INCOME/);
  await expect(page).toHaveURL(/dateFrom=2026-09-29/);
  await page.getByRole('button', { name: /^Período:/ }).click();
  dialog = page.getByRole('dialog', { name: 'Período dos lançamentos' });
  await dialog.getByLabel('Data inicial', { exact: true }).fill('06/10/2026');
  await expect(dialog.getByRole('button', { name: 'Aplicar', exact: true })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Últimos 3 dias', exact: true }).click();
  await dialog.getByRole('button', { name: 'Aplicar', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/dateFrom=2026-09-30/);
  await expect(page).toHaveURL(/dateTo=2026-10-02/);
  await page.getByRole('button', { name: /^Período:/ }).click();
  dialog = page.getByRole('dialog', { name: 'Período dos lançamentos' });
  await dialog.getByRole('button', { name: 'Últimos 7 dias', exact: true }).click();
  await dialog.getByRole('button', { name: 'Aplicar', exact: true }).click();
  await expect(page).toHaveURL(/dateFrom=2026-09-26/);
  await expect(page).toHaveURL(/dateTo=2026-10-02/);
  await page.getByRole('button', { name: /^Período:/ }).click();
  dialog = page.getByRole('dialog', { name: 'Período dos lançamentos' });
  await dialog.getByRole('button', { name: 'Mês', exact: true }).click();
  await dialog.getByLabel('Mês da movimentação', { exact: true }).fill('10/2026');
  await dialog.getByRole('button', { name: 'Aplicar', exact: true }).click();
  await expect(page).not.toHaveURL(/dateFrom=|dateTo=/);
});
