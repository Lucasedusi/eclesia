import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

test.use({ serviceWorkers: "block", viewport: { width: 390, height: 844 }, hasTouch: true });
test.beforeEach(() => {
  test.skip(!process.env.E2E_STORAGE_STATE || !process.env.E2E_FINANCE_FIXTURE ||
    !/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.E2E_BASE_URL ?? ""), "Local finance fixture required");
});

async function open(page: Page, expense = false) {
  const fixture = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
  await page.goto(`/financeiro/lancamentos?unidade=${fixture.unitId}&mes=2026-12`);
  await page.getByRole("button", { name: expense ? "Saída" : "Entrada", exact: true }).tap();
  const dialog = page.getByRole("dialog", { name: expense ? "Nova saída" : "Nova entrada" });
  await expect(dialog.getByText("Etapa 1 de 4")).toBeVisible();
  const field = (name: string) => dialog.getByLabel(name, { exact: true }).and(dialog.locator("select"));
  const panel = dialog.locator("[data-entry-options]");
  const list = panel.getByRole("listbox");
  const search = panel.getByRole("searchbox");
  const next = dialog.getByRole("button", { name: "Continuar", exact: true });
  const pick = async (name: string, text: string) => {
    await field(name).tap();
    await expect(list).toBeFocused();
    await list.getByRole("option", { name: text, exact: true }).tap();
    await expect(panel).toHaveCount(0);
    await expect(field(name)).toBeFocused();
  };
  return { dialog, field, panel, list, search, next, pick, fixture };
}

test("short choices stay keyboard-free and Back dismisses only the unit filter", async ({ page }) => {
  const { dialog, field, panel, list, search, pick } = await open(page);
  const kind = field("Buscar por");
  await kind.tap();
  await expect(list).toBeFocused();
  await expect(search).toHaveCount(0);
  await expect(dialog.locator("[data-modal-body]")).toHaveAttribute("inert", "");
  await list.press("ArrowDown");
  await list.press("Enter");
  await expect(kind).toHaveValue("CPF");
  await pick("Buscar por", "Nome");
  const filter = field("Congregação do membro");
  await filter.tap();
  await expect(list).toBeFocused();
  await expect(search).toBeVisible();
  await expect(list.getByRole("option", { name: "Todas as congregações" })).toHaveAttribute("aria-selected", "true");
  await search.fill("38 teste");
  await expect(list.getByRole("option")).toHaveCount(1);
  await list.getByRole("option").tap();
  const previous = await filter.inputValue();
  expect(previous).not.toBe("");
  await filter.tap();
  await expect(list.locator('[aria-selected="true"]')).toBeInViewport({ ratio: 1 });
  await search.fill("não existe");
  await expect(panel.getByText(/Nenhuma opção encontrada/)).toBeVisible();
  await search.press("Enter");
  await expect(panel).toBeVisible();
  await page.goBack();
  await expect(panel).toHaveCount(0);
  await expect(filter).toBeFocused();
  await expect(filter).toHaveValue(previous);
  await expect(dialog.getByText("Etapa 1 de 4")).toBeVisible();
  await pick("Congregação do membro", "Todas as congregações");
  await expect(filter).toHaveValue("");
});

test("only the list scrolls above the keyboard and focus stays inside the selector", async ({ page }) => {
  const { dialog, field, panel, list, search } = await open(page);
  const trigger = field("Congregação do membro");
  const back = panel.getByRole("button", { name: "Voltar sem alterar" });
  await trigger.tap();
  await expect(list).toHaveAccessibleName("Congregação do membro");
  await list.press("Tab");
  await expect(back).toBeFocused();
  await back.press("Shift+Tab");
  await expect(list).toBeFocused();
  await search.tap();
  await page.evaluate(() => {
    const view = window.visualViewport!;
    Object.defineProperties(view, {
      height: { value: 310, configurable: true },
      offsetTop: { value: 38, configurable: true },
    });
    view.dispatchEvent(new Event("resize"));
    view.dispatchEvent(new Event("scroll"));
  });
  await expect.poll(async () => (await back.boundingBox())!.y).toBeGreaterThanOrEqual(38);
  const box = (await list.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(348);
  expect(box.height).toBeGreaterThanOrEqual(100);
  const surface = (await panel.boundingBox())!;
  expect(surface).toMatchObject({ x: 0, y: 0, width: 390 });
  expect(surface.height).toBeCloseTo(844, 0);
  const queryPosition = await search.boundingBox();
  await list.evaluate(el => { el.scrollTop = el.scrollHeight; });
  expect(await list.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  expect(await search.boundingBox()).toEqual(queryPosition);
  await search.fill("38 teste");
  await expect(list.getByRole("option")).toHaveCount(1);
  await panel.getByRole("button", { name: "Limpar busca" }).tap();
  await expect(search).toHaveValue("");
  await expect(search).toBeFocused();
  await back.tap();
  await expect(trigger).toBeFocused();
  await expect(dialog.locator("[data-modal-body]")).not.toHaveAttribute("inert", "");
});

test("the same identity keeps the draft and switching to member does not open the keyboard", async ({ page }) => {
  const { dialog, field, pick } = await open(page);
  const kind = "Recebido de — Identificação";
  await pick(kind, "Pessoa não cadastrada");
  const name = dialog.getByLabel("Nome da pessoa");
  await name.fill("Pessoa fictícia");
  await pick(kind, "Pessoa não cadastrada");
  await expect(name).toHaveValue("Pessoa fictícia");
  await pick(kind, "Pessoa cadastrada");
  await expect(field(kind)).toBeFocused();
  await expect(dialog.getByLabel("Nome para busca", { exact: true })).not.toBeFocused();
});

test("large category catalogs filter locally, including after rotation", async ({ page }) => {
  const { field, pick, list, panel, search, next } = await open(page);
  await pick("Recebido de — Identificação", "Contribuição coletiva");
  await next.tap();
  await pick("Caixa ou conta", "Caixa principal");
  await next.tap();
  const category = field("Categoria");
  let requests = 0;
  page.on("request", request => {
    // Landscape reveals the desktop navigation, whose links prefetch other routes.
    const headers = request.headers();
    if (request.method() === "GET" && headers.rsc && headers["next-router-prefetch"]) return;
    if (["fetch", "xhr"].includes(request.resourceType())) requests++;
  });
  for (const count of [300, 500, 1000]) {
    // Exercise only the UI with extra in-memory options. Never submit synthetic ids.
    await category.evaluate((select: HTMLSelectElement, size) => {
      select.replaceChildren(new Option("Selecione", ""));
      const fragment = document.createDocumentFragment();
      for (let i = 1; i <= size; i++) {
        const text = i % 2 ? "Água e energia" : "Contribuição de missões";
        fragment.append(new Option(text + " " + i, "test-" + i));
      }
      select.append(fragment);
    }, count);
    await category.tap();
    const rows = list.locator('[role="option"]');
    await expect(rows).toHaveCount(count);
    await expect(panel.getByRole("status")).toHaveText(count + " opções");
    await expect(list).toBeFocused();
    if (count === 500) await page.setViewportSize({ width: 844, height: 390 });
    await list.press("End");
    await expect(rows.last()).toBeInViewport({ ratio: 1 });
    await search.fill("misso  " + count + " CONTRI");
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toHaveText("Contribuição de missões " + count);
    expect((await rows.first().boundingBox())!.height).toBeGreaterThanOrEqual(48);
    await panel.getByRole("button", { name: "Voltar sem alterar" }).tap();
    await expect(category).toBeFocused();
    await expect(category).toHaveValue("");
  }
  expect(requests).toBe(0);
});

for (const expense of [false, true]) {
  test(`touch selection and cancellation preserve the ${expense ? "expense" : "income"} draft`, async ({ page }) => {
    const { dialog, field, panel, list, search, next, pick, fixture } = await open(page, expense);
    let actions = 0;
    page.on("request", request => { if (request.headers()["next-action"]) actions++; });
    await pick(expense ? "Pago a — Identificação" : "Recebido de — Identificação", "Pessoa não cadastrada");
    await dialog.getByLabel("Nome da pessoa").fill("Pessoa fictícia");
    await next.tap();
    await pick("Caixa ou conta", "Caixa principal");
    await expect(field("Forma de pagamento")).toHaveValue(fixture.cashMethod);
    await pick("Forma de pagamento", "Dinheiro");
    await next.tap();
    const amount = dialog.getByLabel("Valor (R$)");
    await amount.fill("12345");
    const value = await amount.inputValue();
    const category = field("Categoria");
    await category.tap();
    await expect(list).toBeFocused();
    await expect(search).not.toBeFocused();
    await expect(list.getByText("Selecione", { exact: true })).toHaveCount(0);
    await expect(list.getByRole("option", { name: expense ? "Dízimo" : "Despesa predial", exact: true })).toHaveCount(0);
    await search.tap();
    await page.setViewportSize({ width: 320, height: 310 });
    await search.fill(expense ? "pred DES" : "misso ofe");
    await expect(list.getByRole("option")).toHaveCount(1);
    await expect(search).toBeInViewport({ ratio: 1 });
    await expect(list.getByRole("option")).toBeInViewport({ ratio: 1 });
    await search.press("Enter");
    await expect(list).toBeFocused();
    await expect(panel).toBeVisible();
    await list.getByRole("option").tap();
    await expect(category).toBeFocused();
    await page.setViewportSize({ width: 390, height: 610 });
    await expect(field("Departamento")).toHaveValue(expense ? fixture.departmentId : fixture.missionsId);
    await pick("Departamento", expense ? "Missões" : "Tesouraria");
    const department = await field("Departamento").inputValue();
    await pick("Categoria", expense ? "Despesa predial" : "Oferta de missões");
    await expect(field("Departamento")).toHaveValue(department);
    const scroller = dialog.locator("[data-entry-scroll]");
    const position = await scroller.evaluate(el => el.scrollTop);
    await category.tap();
    await search.fill("abc");
    await search.press("Escape");
    await expect(category).toBeFocused();
    expect(await scroller.evaluate(el => el.scrollTop)).toBe(position);
    await expect(category).toHaveValue(expense ? fixture.expenseId : fixture.missionsOfferingId);
    await expect(amount).toHaveValue(value);
    if (!expense) {
      await pick("Categoria", "Dízimo");
      await field("Classificação do dízimo").tap();
      await search.fill("DIAC");
      await list.getByRole("option", { name: "Diácono" }).tap();
      await expect(field("Classificação do dízimo")).toHaveValue(fixture.classificationId);
    }
    await dialog.getByRole("button", { name: "Conferir", exact: true }).tap();
    await expect(dialog.getByText("Etapa 4 de 4")).toBeVisible();
    expect(actions).toBe(0);
  });
}
