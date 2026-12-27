import { printRoute, watchPrint } from "./finance-print-device";
import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

test.use({ serviceWorkers: "block", viewport: { width: 390, height: 844 }, hasTouch: true });
test.beforeEach(() => {
  test.skip(!process.env.E2E_STORAGE_STATE || !process.env.E2E_FINANCE_FIXTURE ||
    !/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.E2E_BASE_URL ?? ""), "Local finance fixture required");
});

async function open(page: Page, expense = false) {
  const f = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
  await page.goto(`/financeiro/lancamentos?unidade=${f.unitId}&mes=2026-12`);
  await page.getByRole("button", { name: expense ? "Saída" : "Entrada", exact: true }).tap();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Etapa 1 de 4")).toBeVisible();
  const button = (name: string) => dialog.getByRole("button", { name, exact: true });
  return { f, dialog, button };
}

// Exercise visual-only resizing separately from a change to the layout viewport.
async function viewport(page: Page, height: number, offsetTop: number) {
  await page.evaluate(({ height, offsetTop }) => {
    const view = window.visualViewport!;
    Object.defineProperties(view, {
      height: { value: height, configurable: true },
      offsetTop: { value: offsetTop, configurable: true },
    });
    view.dispatchEvent(new Event("resize"));
    view.dispatchEvent(new Event("scroll"));
  }, { height, offsetTop });
}

test("keyboard keeps the search, results and modal surface together even before typing", async ({ page }) => {
  const { dialog, button } = await open(page);
  const field = dialog.getByLabel("Nome para busca", { exact: true });
  const filter = dialog.getByLabel("Congregação do membro", { exact: true });
  await expect(filter).toBeVisible();
  const progress = dialog.getByText("Etapa 1 de 4");
  const normal = (await progress.boundingBox())!;
  await field.tap();
  await viewport(page, 340, 38);
  await expect(button("Continuar")).toBeHidden();
  await expect.poll(async () => (await dialog.boundingBox())!.height).toBeGreaterThanOrEqual(844);
  await expect.poll(async () => (await progress.boundingBox())!.y - 38).toBeLessThan(normal.y);
  await expect(field).toBeFocused();
  await field.fill("Pessoa Financeiro");
  const result = dialog.locator("[data-member-option]").first();
  await expect(result).toBeVisible();
  for (const [height, top] of [[340, 38], [310, 12], [390, 0]]) {
    await viewport(page, height, top);
    await expect.poll(async () => {
      const input = (await field.boundingBox())!;
      const item = (await result.boundingBox())!;
      return input.y >= top && item.y >= input.y + input.height && item.y + item.height <= top + height;
    }).toBe(true);
  }
  await result.tap();
  await viewport(page, 844, 0);
  const remove = button("Remover pessoa selecionada");
  await expect(remove).toBeVisible();
  await expect(remove).toHaveText("");
  expect((await remove.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  await expect(button("Continuar")).toBeVisible();
  await remove.tap();
  await expect(field).toBeFocused();
  await expect(dialog.getByText("Etapa 1 de 4")).toBeVisible();
});

test("the administrator sees the unit before name and can dismiss the keyboard", async ({ page }) => {
  const { dialog, button } = await open(page);
  const field = dialog.getByLabel("Nome para busca", { exact: true });
  const filter = dialog.getByLabel("Congregação do membro", { exact: true });
  expect((await filter.boundingBox())!.y).toBeLessThan((await field.boundingBox())!.y);
  await field.focus();
  await viewport(page, 365, 0);
  await expect(button("Continuar")).toBeHidden();
  await viewport(page, 844, 0);
  await expect(button("Continuar")).toBeVisible();
  await dialog.getByLabel("Buscar por").selectOption("MEMBER_CODE");
  await expect(filter).toHaveCount(0);
});

test("layout resize keeps the query accessible when scrolling several matches", async ({ page }) => {
  const { dialog, button } = await open(page);
  const field = dialog.getByLabel("Nome para busca", { exact: true });
  await field.tap();
  await page.setViewportSize({ width: 390, height: 330 });
  await expect(button("Continuar")).toBeHidden();
  // The expanded local finance fixture supplies repeated names in all units.
  await field.fill("Cadastro simulado");
  const options = dialog.locator("[data-member-option]");
  await expect(options).toHaveCount(5);
  await dialog.locator("[data-entry-scroll]").evaluate(element => { element.scrollTop = element.scrollHeight; });
  await expect(field).toBeInViewport({ ratio: 1 });
  await expect(options.last()).toBeInViewport({ ratio: 1 });
  await field.fill("Pessoa Financeiro");
  await expect(options.first()).toContainText("Pessoa Financeiro");
  await expect(options.first()).toBeInViewport({ ratio: 1 });
  const query = (await field.boundingBox())!;
  expect((await options.first().boundingBox())!.y).toBeGreaterThanOrEqual(query.y + query.height);
  await options.first().tap();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(dialog.locator(".finance-member-choice")).toBeFocused();
  await expect(button("Continuar")).toBeVisible();
});

test("member lookup shows placeholders without losing focus and clears them on cancellation or completion", async ({ page }) => {
  const { dialog } = await open(page);
  const field = dialog.getByLabel("Nome para busca", { exact: true });
  const rows = dialog.locator(".finance-member-results .finance-skeleton-block");
  const release = Promise.withResolvers<void>();
  let calls = 0;
  await page.route(page.url(), async route => {
    if (route.request().headers()["next-action"]) {
      calls++;
      await release.promise;
    }
    await route.continue();
  });
  await field.tap();
  await viewport(page, 340, 0);
  await field.fill("Pe");
  await expect(rows).toHaveCount(0);
  await field.fill("Pes");
  try {
    await expect.poll(() => calls).toBe(1);
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toHaveAttribute("aria-hidden", "true");
    await expect(dialog.getByText("Buscando…")).toBeVisible();
    await expect(field).toBeFocused();
    const row = (await rows.first().boundingBox())!;
    expect(row.height).toBeGreaterThanOrEqual(44);
    expect(row.y + row.height).toBeLessThanOrEqual(340);
    await field.fill("");
    await expect(rows).toHaveCount(0);
    await expect(dialog.getByText("Buscando…")).toHaveCount(0);
  } finally {
    release.resolve();
  }
  await field.fill("Pessoa Financeiro");
  await expect(dialog.locator("[data-member-option]").first()).toContainText("Pessoa Financeiro");
  await expect(rows).toHaveCount(0);
  await expect(field).toBeFocused();
  expect(calls).toBe(2);
});

for (const expense of [false, true]) {
  test(`new person after saving a mobile ${expense ? "payment" : "receipt"} follows all four steps`, async ({ page }) => {
    const { dialog, button, f } = await open(page, expense);
    const kind = dialog.getByRole("combobox", { name: /Identificação/ });
    await kind.selectOption("UNREGISTERED");
    await dialog.getByLabel("Nome da pessoa").fill("Pessoa fictícia");
    await button("Continuar").tap();
    const account = dialog.getByLabel("Caixa ou conta", { exact: true });
    await account.selectOption(f.boxes[f.unitId].cash);
    await button("Continuar").tap();
    const amount = dialog.getByLabel("Valor (R$)");
    await amount.fill("321");
    await dialog.getByLabel("Categoria", { exact: true }).selectOption(expense ? f.expenseId : f.offeringId);
    await button("Conferir").tap();
    await button("Salvar").tap();
    await expect(dialog.getByText("Lançamento confirmado.")).toBeVisible();
    await kind.selectOption("MEMBER");
    await dialog.getByLabel("Nome para busca", { exact: true }).fill("Pessoa Financeiro");
    await dialog.locator("[data-member-option]").first().tap();
    await expect(dialog.getByText(/Recebimento anterior|Pagamento anterior/)).toHaveCount(0);
    await expect(button("Manter e informar valor")).toHaveCount(0);
    await expect(button(expense ? "Alterar pagamento" : "Alterar recebimento")).toHaveCount(0);
    await button("Continuar").tap();
    await expect(dialog.getByText("Etapa 2 de 4")).toBeVisible();
    await expect(account).toHaveValue(f.boxes[f.unitId].cash);
    await button("Continuar").tap();
    await expect(amount).toHaveValue("");
    await amount.fill("100");
    await button("Conferir").tap();
    await expect(dialog.getByText("Etapa 4 de 4")).toBeVisible();
    await expect(dialog.getByText("Pessoa fictícia")).toHaveCount(0);
  });

  for (const platform of ["android", "iphone"] as const) {
    test(`${platform} ${expense ? "expense" : "income"} prints only after confirmation and reuses the receipt`, async ({ page, context }) => {
      await watchPrint(page, platform);
      const ids: string[] = [];
      page.on("request", r => { if (r.url().endsWith(printRoute)) ids.push(r.postDataJSON().receiptId); });
      const { dialog, button, f } = await open(page, expense);
      if (!expense) await dialog.getByRole("combobox", { name: /Identificação/ }).selectOption("COLLECTIVE");
      await button("Continuar").tap();
      await dialog.getByLabel("Caixa ou conta", { exact: true }).selectOption(f.boxes[f.unitId].cash);
      await button("Continuar").tap();
      await dialog.getByLabel("Valor (R$)").fill("321");
      await dialog.getByLabel("Categoria", { exact: true }).selectOption(expense ? f.expenseId : f.offeringId);
      await button("Conferir").tap();
      await expect(button("Salvar")).toBeVisible();
      await expect(button("Salvar e continuar")).toHaveCount(0);
      let writes = 0;
      const release = Promise.withResolvers<void>();
      await page.route(page.url(), async route => {
        if (route.request().headers()["next-action"]) {
          writes++;
          await release.promise;
        }
        await route.continue();
      });
      try {
        await button("Salvar e imprimir").tap();
        await expect.poll(() => writes).toBe(1);
        expect(ids).toEqual([]);
        expect(context.pages()).toHaveLength(1);
        await expect(dialog.getByText("Lançamento confirmado.")).toHaveCount(0);
      } finally { release.resolve(); }
      const html = page.locator("html");
      await expect(html).toHaveAttribute("data-shared", platform === "iphone"
        ? "files|1|comprovante.escpos|application/octet-stream|1b40"
        : "files|1|comprovante.pdf|application/pdf|%PDF-");
      await expect(dialog.getByText("Etapa 1 de 4")).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Imprimir pelo navegador" })).toHaveCount(0);
      await expect(dialog.getByText(/RawBT|Thermer/)).toHaveCount(0);
      const primary = await button("Imprimir").boundingBox();
      const share = await button("Compartilhar").boundingBox();
      expect(primary!.width).toBeCloseTo(share!.width, 0);
      expect(primary!.height).toBeGreaterThanOrEqual(44);
      await button("Imprimir").tap();
      await expect(html).toHaveAttribute("data-shares", "2");
      await expect(html).not.toHaveAttribute("data-prints", "1");
      expect(ids).toEqual([ids[0], ids[0]]);
      expect(context.pages()).toHaveLength(1);
      expect(writes).toBe(1);
      if (platform === "iphone" && !expense) {
        await button("Compartilhar").tap();
        await button("Enviar").tap();
        await expect(html).toHaveAttribute("data-shared", "title,url|0");
        expect(ids).toHaveLength(2);
      }
      await button("Fechar confirmação").tap();
      await expect(dialog.getByText("Lançamento confirmado.")).toHaveCount(0);
      await expect(dialog.locator("[data-entry-heading]")).toBeFocused();
      await expect(dialog.getByText("Etapa 1 de 4")).toBeVisible();
      await button("Fechar modal").tap();
      await expect(page.getByText("Lançamento confirmado.")).toHaveCount(0);
    });
  }
}

for (const [platform, dismiss] of [["android", false], ["iphone", false], ["iphone", true]] as const) {
  test(`${platform} discards a pending receipt on ${dismiss ? "dismissal" : "new expense"}`, async ({ page }) => {
    await watchPrint(page, platform, "expired");
    const { dialog, button, f } = await open(page, true);
    await button("Continuar").tap();
    await dialog.getByLabel("Caixa ou conta", { exact: true }).selectOption(f.boxes[f.unitId].cash);
    await button("Continuar").tap();
    await dialog.getByLabel("Valor (R$)").fill("321");
    await dialog.getByLabel("Categoria", { exact: true }).selectOption(f.expenseId);
    await button("Conferir").tap();
    await button("Salvar e imprimir").tap();
    await expect(button("Escolher aplicativo")).toBeVisible();
    if (dismiss) await button("Fechar confirmação").tap();
    else {
      await button("Continuar").tap();
      await expect(dialog.getByText("Etapa 2 de 4")).toBeVisible();
      await button("Voltar").tap();
    }
    await expect(page.locator("html")).not.toHaveAttribute("data-shares", /.+/);
    await expect(dialog.getByText("Etapa 1 de 4")).toBeVisible();
    await expect(button("Escolher aplicativo")).toHaveCount(0);
    await expect(dialog.getByText("Lançamento confirmado.")).toHaveCount(0);
  });
}

test("iphone Save waits for Print and a failed preparation retries the same receipt", async ({ page, context }) => {
  await watchPrint(page, "iphone");
  const { button, f, dialog } = await open(page, true);
  await button("Continuar").tap();
  await dialog.getByLabel("Caixa ou conta", { exact: true }).selectOption(f.boxes[f.unitId].cash);
  await button("Continuar").tap();
  await dialog.getByLabel("Valor (R$)").fill("321");
  await dialog.getByLabel("Categoria", { exact: true }).selectOption(f.expenseId);
  await button("Conferir").tap();
  const ids: string[] = [];
  let writes = 0;
  page.on("request", req => {
    if (req.headers()["next-action"]) writes++;
    if (req.url().endsWith(printRoute)) ids.push(req.postDataJSON().receiptId);
  });
  await page.route("**" + printRoute, route => route.fulfill({ status: 500 }), { times: 1 });
  await button("Salvar").tap();
  const confirmed = dialog.getByText("Lançamento confirmado.", { exact: true });
  await expect(confirmed).toBeVisible();
  expect(ids).toEqual([]);
  await button("Imprimir").tap();
  await expect(dialog.getByText("Não foi possível abrir a impressão. O lançamento continua confirmado.")).toBeVisible();
  await button("Tentar novamente").tap();
  await expect(page.locator("html")).toHaveAttribute("data-shares", "1");
  await expect(confirmed).toBeVisible();
  expect(ids).toEqual([expect.any(String), ids[0]]);
  expect(writes).toBe(1);
  expect(context.pages()).toHaveLength(1);
});
