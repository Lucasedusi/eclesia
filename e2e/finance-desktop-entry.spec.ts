import { printRoute, watchPrint } from "./finance-print-device";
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
  // The drawer translates and scales for 220 ms. Measure only the settled layout.
  await panel.evaluate(async el => { await Promise.all(el.getAnimations().map(animation => animation.finished)); });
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
  test("desktop " + (expense ? "expense" : "income") + " keeps its actions visible and shows a two-column summary without edit buttons", async ({ page }) => {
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
    await expect(summary.getByRole("button")).toHaveCount(0);
    await expect(summary.getByRole("term").first()).toHaveText(expense ? "Pago a" : "Recebido de");
    await expect(summary).toContainText("12,34");
    await amount.focus();
    await amount.press("Enter");
    await expect(panel).toBeVisible();
    await expect(amount).toHaveValue("12,34");
    await expect(amount).toBeFocused();
  });
}

for (const expense of [false, true]) {
  test("desktop layout pairs fields and emphasizes the " + (expense ? "expense" : "income") + " amount", async ({ page }) => {
    const { panel, f } = await open(page, expense);
    const rect = async (name: string) => (await panel.getByLabel(name, { exact: true }).boundingBox())!;
    await expect(panel).toHaveCSS("width", "650px");
    const date = await rect("Data");
    const month = await rect("Mês de referência");
    const box = await rect("Caixa ou conta");
    const method = await rect("Forma de pagamento");
    const value = await rect("Valor (R$)");
    const category = await rect("Categoria");
    const department = await rect("Departamento");
    expect(date.y).toBe(month.y);
    expect(box.y).toBe(method.y);
    expect(box.y).toBeGreaterThan(date.y + date.height);
    expect(category.y).toBe(department.y);
    expect(category.y).toBeGreaterThan(value.y + value.height);
    expect(value.height).toBeGreaterThanOrEqual(56);
    expect(value.width).toBeCloseTo(department.x + department.width - category.x, 0);
    expect([box.x, value.x, category.x]).toEqual([date.x, date.x, date.x]);
    if (!expense) {
      await panel.getByLabel("Categoria", { exact: true }).selectOption(f.titheId);
      const classification = await rect("Classificação do dízimo");
      expect(classification.width).toBeCloseTo(value.width, 0);
      expect(classification.y).toBeGreaterThan(category.y);
    }
  });
}

test("floating results preserve the fields, support paging and dismiss without changing the person", async ({ page }) => {
  const { panel } = await open(page);
  const name = panel.getByLabel("Nome para busca", { exact: true });
  const value = panel.getByLabel("Valor (R$)");
  const top = (await value.boundingBox())!.y;
  const results = panel.getByRole("listbox", { name: "Resultados da busca de membros" });
  await name.fill("Cadastro simulado");
  await expect(results.getByRole("option")).toHaveCount(5);
  await expect(name).toBeFocused();
  expect((await value.boundingBox())!.y).toBe(top);
  await button(panel, "Próxima").click();
  await expect(panel.getByText(/Página 2 ·/)).toBeVisible();
  await expect(name).toBeFocused();
  await name.press("ArrowDown");
  await expect(name).toHaveAttribute("aria-activedescendant", /option-0$/);
  await name.press("ArrowDown");
  await expect(name).toHaveAttribute("aria-activedescendant", /option-1$/);
  await name.press("ArrowUp");
  await name.press("PageUp");
  await expect(panel.getByText(/Página 1 ·/)).toBeVisible();
  await expect(name).toBeFocused();
  await name.press("Escape");
  await expect(results).toHaveCount(0);
  await expect(name).toHaveValue("Cadastro simulado");
  await name.press("Enter");
  await expect(results).toBeVisible();
  await panel.getByRole("heading", { name: "Identificação" }).click();
  await expect(results).toHaveCount(0);
  await expect(name).toHaveValue("Cadastro simulado");
  expect((await value.boundingBox())!.y).toBe(top);
});

test("desktop lookup keeps the query when the unit changes and handles an empty page", async ({ page }) => {
  const { panel, f } = await open(page);
  const name = panel.getByRole("combobox", {name: "Nome para busca"});
  const filter = panel.getByLabel("Congregação do membro");
  const found = panel.getByRole("option", { name: /Pessoa Financeiro Teste/ });
  await name.fill("Teste Financeiro");
  await expect(found).toBeVisible();
  await filter.selectOption(f.unitId);
  await expect(name).toHaveValue("Teste Financeiro");
  await expect(panel.getByText(/Nenhuma pessoa encontrada/)).toBeVisible();
  await expect(found).toHaveCount(0);
  await filter.selectOption(f.headquartersId);
  await expect(found).toBeVisible();
  await name.fill("Te");
  await expect(name).toHaveAttribute("aria-expanded", "false");
  await expect(found).toHaveCount(0);
});

test("dismissing a pending search invalidates late results and leaves the modal intact", async ({ page }) => {
  const { panel } = await open(page);
  const name = panel.getByLabel("Nome para busca", { exact: true });
  const hold = Promise.withResolvers<void>();
  const lookup = page.waitForResponse(r => Boolean(r.request().headers()["next-action"]));
  await page.route("**/financeiro/lancamentos?**", async route => {
    if (route.request().headers()["next-action"]) await hold.promise;
    await route.continue();
  });
  try {
    await name.fill("Cadastro simulado");
    await expect(button(panel, "Buscar pessoa")).toHaveAttribute("aria-busy", "true");
    await name.press("Escape");
  } finally { hold.resolve(); }
  await lookup;
  await expect(name).toHaveAttribute("aria-expanded", "false");
  await expect(panel.getByRole("listbox")).toHaveCount(0);
  await expect(name).toBeFocused();
});

test("member filter precedes name and typing shows feedback before results", async ({ page }) => {
  const { panel } = await open(page);
  const name = panel.getByLabel("Nome para busca", { exact: true });
  await expect(name).toBeFocused();
  const unit = panel.getByLabel("Congregação do membro");
  expect((await unit.boundingBox())!.y).toBeLessThan((await name.boundingBox())!.y);
  const top = (await panel.getByLabel("Valor (R$)").boundingBox())!.y;
  const hold = Promise.withResolvers<void>();
  await page.route("**/financeiro/lancamentos?**", async route => {
    if (route.request().headers()["next-action"]) await hold.promise;
    await route.continue();
  });
  try {
    await name.fill("Teste Financeiro");
    await expect(panel.getByText("Buscando…")).toBeVisible();
    expect((await panel.getByLabel("Valor (R$)").boundingBox())!.y).toBe(top);
    await expect(panel.locator(".finance-member-results [aria-hidden=true]").first()).toBeVisible();
    await expect(name).toBeFocused();
  } finally { hold.resolve(); }
  await expect(panel.getByRole("option", { name: /Pessoa Financeiro Teste/ })).toBeVisible();
  await name.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(button(panel, "Trocar pessoa")).toBeVisible();
  await expect(panel.getByLabel("Caixa ou conta")).toBeFocused();
});

test("a short desktop viewport scrolls to the amount without covering it with the fixed footer", async ({ page }) => {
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
  await expect(panel.getByLabel("Nome para busca", { exact: true })).toBeFocused();
  const amount = panel.getByLabel("Valor (R$)");
  await amount.scrollIntoViewIfNeeded();
  await expect(amount).toBeInViewport({ ratio: 1 });
  await expect(button(panel, "Salvar e continuar")).toBeInViewport({ ratio: 1 });
});

test("short windows keep member pagination and highlighted options above the footer", async ({ page }) => {
  await page.setViewportSize({width: 1024, height: 650});
  const { panel } = await open(page);
  const name = panel.getByLabel("Nome para busca", { exact: true });
  await name.fill("Cadastro simulado");
  const list = panel.getByRole("listbox", { name: "Resultados da busca de membros" });
  await expect(list.getByRole("option")).toHaveCount(5);
  const next = button(panel, "Próxima");
  await expect(next).toBeInViewport({ratio: 1});
  const bounds = (await next.boundingBox())!;
  expect(bounds.y + bounds.height).toBeLessThan((await button(panel, "Salvar e continuar").boundingBox())!.y);
  await name.press("ArrowUp");
  await expect(list.getByRole("option", { selected: true })).toBeInViewport({ratio: 1});
  await name.press("PageDown");
  await expect(panel.getByText(/Página 2 ·/)).toBeVisible();
  await list.getByRole("option").first().click();
  await expect(button(panel, "Trocar pessoa")).toBeVisible();
  await expect(panel.getByLabel("Caixa ou conta")).toBeFocused();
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
  let prints = 0;
  page.on("request", r => { if (r.url().endsWith(printRoute)) prints++; });
  await amount.press("Control+Enter");
  await expect(panel.getByText("Lançamento confirmado.")).toBeVisible();
  await expect(button(panel,"Compartilhar")).toBeVisible();
  await expect(button(panel,"Fechar confirmação")).toBeVisible();
  await expect(panel.getByLabel("Nome para busca",{exact:true})).toBeFocused();
  await panel.getByLabel("Nome para busca",{exact:true}).fill("x");
  await expect(panel.getByText("Lançamento confirmado.")).toHaveCount(0);
  await expect(panel.getByRole("button",{name:"Imprimir",exact:true})).toHaveCount(0);
  await expect(amount).toHaveValue("");
  expect(prints).toBe(0);
});

for (const denied of ["print", "link"]) {
  test(`denied ${denied} keeps the confirmation but removes previously prepared files and links`, async ({ page }) => {
    await watchPrint(page, "android", "expired");
    const { panel } = await fill(page);
    await button(panel, "Salvar e continuar").click();
    await expect(button(panel, "Compartilhar")).toBeVisible();
    if (denied === "print") {
      await button(panel, "Compartilhar").click();
      await expect(button(panel, "Copiar link")).toBeVisible();
      await page.route("**" + printRoute, route => route.fulfill({ status: 403 }));
      await button(panel, "Imprimir").click();
    } else {
      await button(panel, "Imprimir").click();
      await expect(button(panel, "Escolher aplicativo")).toBeVisible();
      await page.route("**/financeiro/lancamentos?**", route => route.request().headers()["next-action"]
        ? route.continue({ postData: JSON.stringify([fixture().unitId, crypto.randomUUID()]) }) : route.continue());
      await button(panel, "Compartilhar").click();
    }
    await expect(panel.getByRole("alert").filter({ hasText: /acesso/ })).toBeVisible();
    await expect(panel.getByText("Lançamento confirmado.")).toBeVisible();
    await expect(button(panel, "Copiar link")).toHaveCount(0);
    await expect(button(panel, "Compartilhar")).toHaveCount(0);
    await expect(button(panel, "Escolher aplicativo")).toHaveCount(0);
  });
}

test("desktop income prints once and retains focus for the next person", async ({ page, context }) => {
  await watchPrint(page);
  const { panel } = await fill(page);
  await button(panel, "Salvar e imprimir").click();
  await expect(page.locator("html")).toHaveAttribute("data-prints", "1");
  await expect(panel.getByLabel("Nome para busca", { exact: true })).toBeFocused();
  expect(context.pages()).toHaveLength(1);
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
  await watchPrint(page);
  const { panel, amount } = await fill(page,true);
  await amount.fill("");
  await button(panel,"Salvar e continuar").click();
  await expect(amount).toBeFocused();
  await expect(panel.getByRole("alert")).toContainText("valor");
  await amount.fill("1234");
  await amount.press("Control+Shift+Enter");
  await expect(page.locator("html")).toHaveAttribute("data-prints","1");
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

test("new entry discards a delayed Android delivery on a wide screen", async ({ page }) => {
  await watchPrint(page, "android");
  const { panel } = await fill(page);
  const intercepted = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const done = Promise.withResolvers<void>();
  await page.route("**" + printRoute, async route => {
    const response = await route.fetch();
    intercepted.resolve();
    await release.promise;
    try { await route.fulfill({ response }); } finally { done.resolve(); }
  });
  await button(panel, "Salvar e imprimir").click();
  await intercepted.promise;
  try {
    await expect(panel.getByText("Lançamento confirmado.")).toBeVisible();
    await panel.getByLabel("Nome para busca", { exact: true }).fill("Próxima pessoa");
    await expect(panel.getByText("Lançamento confirmado.")).toHaveCount(0);
  } finally { release.resolve(); }
  await done.promise;
  await expect(panel.getByLabel("Nome para busca", { exact: true })).toHaveValue("Próxima pessoa");
  await expect(page.locator("html")).not.toHaveAttribute("data-shares", "1");
});
