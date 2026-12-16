import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

test.use({ serviceWorkers: "block", viewport: { width: 360, height: 780 }, hasTouch: true });
test.beforeEach(() => {
  test.skip(!process.env.E2E_STORAGE_STATE || !process.env.E2E_FINANCE_FIXTURE ||
    !/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.E2E_BASE_URL ?? ""), "Local finance fixture required");
});

const button = (root: Page | Locator, name: string) => root.getByRole("button", { name, exact: true });
const card = (page: Page) => page.locator("button.finance-mobile-transaction-card");
const details = (page: Page) => page.getByRole("dialog", { name: "Detalhes do lançamento" });
const reason = (dialog: Locator) => dialog.getByLabel("Justificativa da correção");

async function createEntry(page: Page, expense: boolean, withFile = false) {
  const f = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
  const name = "Pessoa de teste " + crypto.randomUUID().slice(0, 10);
  const url = "/financeiro/lancamentos?unidade=" + f.unitId + "&mes=2026-09&search=" + encodeURIComponent(name);
  await page.goto(url);
  await button(page, expense ? "Saída" : "Entrada").tap();
  const form = page.getByRole("dialog");
  await form.getByRole("combobox", { name: /Identificação/ }).selectOption("UNREGISTERED");
  await form.getByLabel("Nome da pessoa").fill(name);
  await button(form, "Continuar").tap();
  await form.getByLabel("Data", { exact: true }).fill("15/09/2026");
  await form.getByLabel("Mês de referência", { exact: true }).fill("08/2026");
  await form.getByLabel("Caixa ou conta").selectOption(f.boxes[f.unitId].cash);
  await button(form, "Continuar").tap();
  await form.getByLabel("Valor (R$)").fill("3200");
  await form.getByLabel("Categoria", { exact: true }).selectOption(expense ? f.expenseId : f.offeringId);
  if (withFile) {
    await form.locator("summary").tap();
    await form.locator("input[type=file]").setInputFiles({
      name: "original.pdf", mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF"),
    });
    await expect(form.getByText("original.pdf", { exact: true })).toBeVisible();
  }
  await button(form, "Conferir").tap();
  await button(form, "Salvar").tap();
  await expect(form.getByText("Lançamento confirmado.")).toBeVisible();
  await button(form, "Fechar modal").tap();
  await expect(card(page)).toHaveCount(1);
  return { name, url };
}

async function correct(page: Page) {
  await card(page).tap();
  await button(details(page), "Corrigir lançamento").tap();
  const dialog = page.getByRole("dialog", { name: "Corrigir lançamento" });
  await expect(dialog.getByRole("heading", { name: "Confira a correção" })).toBeVisible();
  await expect(button(dialog, "Salvar e imprimir")).toHaveCount(0);
  await expect(button(dialog, "Salvar correção")).toBeVisible();
  return dialog;
}

for (const expense of [false, true]) {
  test(`mobile ${expense ? "expense" : "income"} review validates changes and preserves history`, async ({ page }) => {
    const { name } = await createEntry(page, expense, !expense);
    const dialog = await correct(page);
    const review = dialog.getByRole("group", { name: "Conferência do lançamento" });
    await expect(review).toContainText(name);
    await expect(review).toContainText("08/2026");
    let saves = 0;
    page.on("request", request => { if (request.headers()["next-action"]) saves++; });
    await reason(dialog).fill("   abc  ");
    await button(dialog, "Salvar correção").tap();
    await expect(reason(dialog)).toBeFocused();
    await expect(dialog.getByRole("alert")).toContainText("5 caracteres");
    const note = "Revisão fictícia de valor";
    await reason(dialog).fill(note);
    await button(dialog, "Editar identificação").tap();
    await expect(dialog.getByLabel("Nome da pessoa")).toHaveValue(name);
    await page.goBack();
    await expect(reason(dialog)).toHaveValue(note);
    await button(dialog, expense ? "Editar pagamento" : "Editar recebimento").tap();
    await dialog.getByLabel("Referência do pagamento").fill("Teste de referência");
    await button(dialog, "Voltar à conferência").tap();
    await button(dialog, expense ? "Editar dados da saída" : "Editar dados da entrada").tap();
    const amount = dialog.getByLabel("Valor (R$)");
    await amount.fill("0");
    await button(dialog, "Voltar à conferência").tap();
    await expect(amount).toBeFocused();
    await amount.fill("4312");
    const category = dialog.getByLabel("Categoria", { exact: true });
    await category.tap();
    await expect(dialog.getByRole("listbox")).toBeFocused();
    await page.goBack();
    await expect(category).toBeFocused();
    await dialog.locator("summary").tap();
    await dialog.getByLabel("Observações").fill("Observação de teste");
    if (!expense) await expect(dialog.getByText("original.pdf", { exact: true })).toBeVisible();
    await button(dialog, "Voltar à conferência").tap();
    await expect(review).toContainText("43,12");
    await expect(review).toContainText("Observação de teste");
    await expect(review).toContainText("Teste de referência");
    await expect(reason(dialog)).toHaveValue(note);
    expect(saves).toBe(0);
    // A deliberate keyboard activation is independent from double taps on the footer.
    await button(dialog, "Salvar correção").press("Enter");
    await expect(dialog).toHaveCount(0);
    expect(saves).toBe(1);
    await expect(card(page)).toContainText("43,12");
    await card(page).tap();
    const detail = details(page);
    await expect(detail.getByText(/Substituído/)).toHaveCount(1);
    if (!expense) await expect(button(detail, "original.pdf")).toBeVisible();
    await detail.locator(".finance-transaction-history summary").tap();
    await expect(detail.getByText(note)).toBeVisible();
    await expect(detail.getByText(/Revisão 2/)).toBeVisible();
    await button(detail, "Corrigir lançamento").tap();
    await expect(review).toContainText("Observação de teste");
    await expect(review).toContainText("Teste de referência");
    await expect(review).toContainText("08/2026");
    await expect(reason(dialog)).toHaveValue("");
    await page.goBack();
    await expect(dialog).toHaveCount(0);
  });
}

test("a lost response retries the same correction and replaces only one receipt", async ({ page }) => {
  await createEntry(page, false);
  const dialog = await correct(page);
  await button(dialog, "Editar dados da entrada").tap();
  await dialog.getByLabel("Valor (R$)").fill("7280");
  await button(dialog, "Voltar à conferência").tap();
  await reason(dialog).fill("Correção com perda de resposta");
  let calls = 0;
  await page.route("**/financeiro/lancamentos?**", async route => {
    if (!route.request().headers()["next-action"] || ++calls !== 1) return route.continue();
    await route.fetch();
    await route.abort("connectionfailed");
  });
  await button(dialog, "Salvar correção").tap();
  await expect(button(dialog, "Verificar lançamento")).toBeVisible();
  await expect(reason(dialog)).toBeDisabled();
  await button(dialog, "Verificar lançamento").tap();
  await expect(dialog).toHaveCount(0);
  expect(calls).toBe(2);
  await expect(card(page)).toContainText("72,80");
  await card(page).tap();
  await expect(details(page).getByText(/Substituído/)).toHaveCount(1);
  await expect(details(page).locator(".finance-transaction-history summary")).toContainText("2 registros");
});

test("a stale correction cannot overwrite another revision and Back protects its draft", async ({ page, context }) => {
  const { url } = await createEntry(page, false);
  const first = await correct(page);
  await reason(first).fill("Primeira revisão do teste");
  const other = await context.newPage();
  try {
    await other.goto(url);
    const second = await correct(other);
    await button(second, "Editar dados da entrada").tap();
    await second.getByLabel("Valor (R$)").fill("2450");
    await button(second, "Voltar à conferência").tap();
    await reason(second).fill("Segunda revisão do teste");
    await button(second, "Salvar correção").tap();
    await expect(second).toHaveCount(0);
    await expect(card(other)).toContainText("24,50");
    await button(first, "Salvar correção").tap();
    await expect(first.getByRole("alert")).toContainText(/registro mudou/);
    page.once("dialog", prompt => prompt.dismiss());
    await page.goBack();
    await expect(reason(first)).toHaveValue("Primeira revisão do teste");
    page.once("dialog", prompt => prompt.accept());
    await page.goBack();
    await expect(first).toHaveCount(0);
    await page.reload();
    await expect(card(page)).toContainText("24,50");
  } finally { await other.close(); }
});
