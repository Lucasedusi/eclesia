import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

test.use({ serviceWorkers: "block", viewport: { width: 1366, height: 768 } });
test.beforeEach(() => {
  test.skip(!process.env.E2E_STORAGE_STATE || !process.env.E2E_FINANCE_FIXTURE ||
    !/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.E2E_BASE_URL ?? ""), "Isolated finance fixture required");
});
const button = (root: Locator | Page, name: string) => root.getByRole("button", { name, exact: true });
const fixture = () => JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
async function visitList(page: Page) {
  const f = fixture();
  const name = "Teste desktop " + crypto.randomUUID().slice(0, 10);
  await page.goto("/financeiro/lancamentos?unidade=" + f.unitId + "&mes=2026-10&search=" + encodeURIComponent(name));
  return { name, f };
}

async function open(page: Page, expense = false) {
  const { name, f } = await visitList(page);
  await button(page, expense ? "Nova saída" : "Nova entrada").click();
  const panel = page.getByRole("dialog");
  await expect(panel).toBeVisible();
  return { panel, name, f };
}
async function fill(page: Page, expense = false) {
  const { panel, name, f } = await open(page, expense);
  await panel.getByRole("combobox", { name: /Identificação/ }).selectOption("UNREGISTERED");
  await panel.getByLabel("Nome da pessoa").fill(name);
  await panel.getByLabel("Data", { exact: true }).fill("2026-10-13");
  await panel.getByLabel("Caixa ou conta").selectOption(f.boxes[f.unitId].cash);
  await panel.getByLabel("Categoria", { exact: true }).selectOption(expense ? f.expenseId : f.offeringId);
  const amount = panel.getByLabel("Valor (R$)");
  await amount.fill("1234");
  return { panel, name, amount };
}

for (const expense of [false, true]) {
  test("desktop " + (expense ? "expense" : "income") + " keeps its total and actions visible and review returns to the field", async ({ page }) => {
    const { panel, amount } = await fill(page, expense);
    const summary = panel.getByRole("region", { name: "Conferência do lançamento" });
    for (const [width, height] of [[1366,768],[1280,720],[768,620],[1920,1080]]) {
      await page.setViewportSize({ width, height });
      await panel.getByLabel("Nome da pessoa").focus();
      for (const title of ["Salvar e continuar", "Salvar e imprimir", "Salvar e fechar"]) {
        await expect(button(panel, title)).toBeInViewport({ ratio: 1 });
      }
      await expect(panel.locator(".finance-entry-review-total")).toContainText("12,34");
      expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    }
    await button(summary, expense ? "Editar dados da saída" : "Editar dados da entrada").click();
    await expect(amount).toBeFocused();
    await amount.press("Enter");
    await expect(panel).toBeVisible();
    await expect(amount).toHaveValue("12,34");
    await button(summary, "Editar identificação").click();
    await expect(panel.getByLabel("Nome da pessoa")).toBeFocused();
  });
}

test("member filter precedes name and typing shows feedback before results", async ({ page }) => {
  const { panel } = await open(page);
  const name = panel.getByLabel("Nome para busca", { exact: true });
  await expect(name).toBeFocused();
  const unit = panel.getByLabel("Congregação do membro");
  expect((await unit.boundingBox())!.y).toBeLessThan((await name.boundingBox())!.y);
  const hold = Promise.withResolvers<void>();
  await page.route("**/financeiro/lancamentos?**", async route => {
    if (route.request().headers()["next-action"]) await hold.promise;
    await route.continue();
  });
  try {
    await name.fill("Teste Financeiro");
    await expect(panel.getByText("Buscando…")).toBeVisible();
    await expect(panel.locator(".finance-member-results [aria-hidden=true]").first()).toBeVisible();
    await expect(name).toBeFocused();
  } finally { hold.resolve(); }
  await expect(panel.getByRole("button", { name: /Pessoa Financeiro Teste/ })).toBeVisible();
  await name.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(button(panel, "Trocar pessoa")).toBeVisible();
  await expect(panel.getByLabel("Caixa ou conta")).toBeFocused();
});

test("a short desktop viewport shows the whole amount input above the fixed footer", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 650 });
  await visitList(page);
  // WebKit may exclude the scrollbar from the width used by media queries.
  const viewport = await page.evaluate(() => ({
    gutter: window.innerWidth - document.documentElement.clientWidth,
    mobile: window.matchMedia("(max-width: 760px)").matches,
  }));
  if (viewport.mobile) {
    await expect(button(page, "Entrada")).toBeVisible();
    await page.setViewportSize({ width: 768 + viewport.gutter, height: 650 });
  }
  expect(await page.evaluate(() => window.matchMedia("(max-width: 760px)").matches)).toBe(false);
  await button(page, "Nova entrada").click();
  const panel = page.getByRole("dialog", { name: "Nova entrada" });
  await expect(panel.getByLabel("Valor (R$)")).toBeInViewport({ ratio: 1 });
  await expect(button(panel, "Salvar e continuar")).toBeInViewport({ ratio: 1 });
  await expect(panel.getByLabel("Nome para busca", { exact: true })).toBeFocused();
});

test("desktop category search matches tokens in any order and keeps keyboard selection local", async ({ page }) => {
  const { panel } = await open(page);
  const field = panel.getByLabel("Categoria", { exact: true });
  const calls: string[] = [];
  page.on("request", request => { if (request.headers()["next-action"]) calls.push(request.method()); });
  await field.click();
  const search = page.getByRole("combobox", {name: "Buscar em Categoria"});
  await expect(search).toBeFocused();
  await search.fill("culto oferta");
  const list = page.getByRole("listbox", { name: "Categoria" });
  await expect(list.getByRole("option", {name:"Oferta de culto"})).toBeVisible();
  await search.press("Enter");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(fixture().offeringId);
  expect(calls).toEqual([]);
});

test("a pending file blocks buttons and shortcut until removed", async ({ page }) => {
  const { panel, amount } = await fill(page);
  await panel.locator("summary").click();
  await page.route("**/storage/v1/object/upload/sign/**", route => route.abort(), { times: 1 });
  await panel.locator("input[type=file]").setInputFiles({
    name: "falha.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF"),
  });
  await expect(panel.getByText(/envio não confirmado/)).toBeVisible();
  for (const name of ["Salvar e continuar", "Salvar e imprimir", "Salvar e fechar"])
    await expect(button(panel, name)).toBeDisabled();
  await amount.press("Control+Enter");
  await expect(amount).toHaveValue("12,34");
  await button(panel, "Descartar anexo").click();
  await expect(button(panel, "Salvar e continuar")).toBeEnabled();
});

test("large desktop lists search locally and Escape restores the original selection", async ({ page }) => {
  const { panel } = await open(page);
  const field = panel.getByLabel("Categoria", { exact: true });
  const original = await field.inputValue();
  // Only the browser fixture receives this catalog. No generated ID is submitted.
  await field.evaluate((el: HTMLSelectElement) => {
    el.replaceChildren(new Option("Selecione", ""));
    for (let n = 300; n > 0; n--)
      el.add(new Option((n % 2 ? "Água e energia " : "Oferta de missões ") + n, "fake-" + n));
  });
  let calls = 0;
  page.on("request", request => { if (request.headers()["next-action"]) calls++; });
  await field.click();
  const list = page.getByRole("listbox", {name:"Categoria"});
  const search = page.getByRole("combobox", {name:"Buscar em Categoria"});
  await expect(list.getByRole("option")).toHaveCount(300);
  await expect(list.getByRole("option").first()).toHaveAccessibleName("Água e energia 1");
  await search.fill("300 missoes OFERTA");
  await expect(list.getByRole("option")).toHaveCount(1);
  await expect(list.getByRole("option")).toHaveText("Oferta de missões 300");
  await search.fill("inexistente");
  await expect(page.getByText("Nenhuma opção encontrada.")).toBeVisible();
  await search.press("Escape");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(original);
  expect(calls).toBe(0);
});

test("a receipt link is explicit and cannot follow the next transaction", async ({ page }) => {
  const { panel, amount } = await fill(page, true);
  let calls = 0;
  page.on("request", request => { if (request.headers()["next-action"]) calls++; });
  await amount.press("Meta+Enter");
  await expect(button(panel,"Compartilhar")).toBeVisible();
  expect(calls).toBe(1);
  await button(panel,"Compartilhar").click();
  await expect(button(panel,"Copiar link")).toBeVisible();
  expect(calls).toBe(2);
  await amount.fill("125");
  await expect(button(panel,"Copiar link")).toHaveCount(0);
  await expect(button(panel,"Compartilhar")).toHaveCount(0);
  await expect(amount).toHaveValue("1,25");
});

test("shortcut saves once and a new draft dismisses the previous receipt", async ({ page }) => {
  const { panel, amount } = await fill(page);
  await amount.press("Control+Enter");
  await expect(panel.getByText("Lançamento confirmado.")).toBeVisible();
  await expect(button(panel,"Compartilhar")).toBeVisible();
  await expect(button(panel,"Fechar confirmação")).toBeVisible();
  await expect(panel.getByLabel("Nome para busca",{exact:true})).toBeFocused();
  await panel.getByLabel("Nome para busca",{exact:true}).fill("x");
  await expect(panel.getByText("Lançamento confirmado.")).toHaveCount(0);
  await expect(panel.getByRole("link",{name:"Imprimir"})).toHaveCount(0);
  await expect(amount).toHaveValue("");
});

test("desktop requires deliberate confirmation, highlights a correction and validates its reason", async ({ page }) => {
  const { panel, name, amount } = await fill(page);
  await button(panel, "Salvar e fechar").click();
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole("link",{name:"Ver comprovante"})).toHaveCount(0);
  await page.locator(".finance-desktop-transactions tr").filter({hasText:name}).getByRole("button").click();
  await button(panel,"Opções do lançamento").click();
  await button(panel,"Corrigir lançamento").click();
  await expect(panel.getByRole("heading",{name:"Corrigir lançamento"})).toBeVisible();
  await expect(button(panel,"Fechar modal")).not.toBeFocused();
  const data = panel.getByRole("region", {name:"Conferência do lançamento"});
  await expect(data.getByText("Alterado")).toHaveCount(0);
  await amount.fill("1500");
  await expect(data.getByText("Alterado")).toHaveCount(1);
  await expect(amount).toHaveAttribute("aria-description", "Valor alterado nesta correção");
  await amount.fill("1234");
  await expect(data.getByText("Alterado")).toHaveCount(0);
  await expect(amount).not.toHaveAttribute("aria-description");
  await amount.fill("1500");
  const difference = panel.getByRole("group",{name:"Comparação de valores"});
  for(const text of ["12,34","15,00","+R$ 2,66"]) await expect(difference).toContainText(text);
  await button(panel,"Salvar correção").click();
  const reason=panel.getByLabel("Justificativa da correção");
  await expect(reason).toBeFocused();
  await reason.fill("Atualização de teste");
  await button(panel,"Salvar correção").click();
  await expect(panel).toHaveCount(0);
  await expect(page.locator(".finance-desktop-transactions tr").filter({hasText:name})).toContainText("15,00");
});

test("invalid entry points to its missing field and a printing shortcut respects the receipt", async ({ page }) => {
  await page.addInitScript(() => { window.open = () => null; });
  const { panel, amount } = await fill(page,true);
  await amount.fill("");
  await button(panel,"Salvar e continuar").click();
  await expect(amount).toBeFocused();
  await expect(panel.getByRole("alert")).toContainText("valor");
  await amount.fill("1234");
  await amount.press("Control+Shift+Enter");
  await expect(panel.getByText(/A janela de impressão não abriu/)).toBeVisible();
  await button(panel,"Fechar confirmação").click();
  await expect(panel.getByText("Lançamento confirmado.")).toHaveCount(0);
  await expect(panel.getByLabel("Nome da pessoa")).toBeFocused();
  await expect(amount).toHaveValue("");
});

test("keyboard cannot submit on accidental Enter or while choosing a method", async ({ page }) => {
  const { panel, amount } = await fill(page);
  let posts = 0;
  page.on("request", req => { if (req.headers()["next-action"]) posts++; });
  await amount.press("Enter");
  await panel.getByLabel("Categoria", {exact:true}).click();
  const search = page.getByRole("combobox",{name:"Buscar em Categoria"});
  await search.fill("oferta");
  await search.press("Control+Enter");
  await expect(panel).toBeVisible();
  await expect(amount).toHaveValue("12,34");
  expect(posts).toBe(0);
});
