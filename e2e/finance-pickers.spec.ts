import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test.use({ serviceWorkers: "block" });
test.beforeEach(() =>
  test.skip(
    !process.env.E2E_FINANCE_FIXTURE || !process.env.E2E_STORAGE_STATE,
    "Requires local finance fixtures",
  ),
);

for (const width of [390, 1280]) {
  test.describe(`finance pickers at ${width}px`, () => {
    test.use({ viewport: { width, height: 844 }, hasTouch: width === 390 });
    test("entry supports the styled options, typed dates and calendar keyboard navigation", async ({
      page,
    }) => {
      const { unitId } = JSON.parse(
        readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"),
      );
      await page.goto(`/financeiro/lancamentos?unidade=${unitId}&mes=2026-10`);
      await page
        .getByRole("button", {
          name: width === 390 ? "Entrada" : "Nova entrada",
          exact: true,
        })
        .click();
      const form = page.getByRole("dialog", { name: "Nova entrada" });
      const kind = form.getByRole("combobox", { name: "Buscar por" });
      if (width === 390) await kind.tap();
      else await kind.press("ArrowDown");
      const list = form.getByRole("listbox", { name: "Buscar por" });
      await expect(list).toBeVisible();
      await list.press("ArrowDown");
      await list.press("Enter");
      await expect(kind).toHaveValue("CPF");
      await expect(kind).toBeFocused();
      await kind.click();
      await expect(list.getByRole("option", { name: "CPF" })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await list.press("Escape");
      await expect(form).toBeVisible();

      if (width === 390) {
        await form.getByRole("combobox", { name: /Identificação/ }).selectOption("COLLECTIVE");
        await form.getByRole("button", { name: "Continuar", exact: true }).tap();
      }
      const date = form.getByLabel("Data", { exact: true });
      await date.fill("31/02/2028");
      expect(
        await date.evaluate((input) =>
          (input as HTMLInputElement).checkValidity(),
        ),
      ).toBe(false);
      await date.fill("28/02/2028");
      await expect(form.getByLabel("Mês de referência", { exact: true })).toHaveValue("02/2028");
      const trigger = form.getByRole("button", {
        name: "Abrir calendário de data",
      });
      if (width === 390) await trigger.tap();
      else await trigger.click();
      const calendar = form.getByRole("dialog", { name: "Escolher data" });
      const day = calendar.getByRole("button", {
        name: /28 de fevereiro de 2028/,
      });
      await expect(day).toBeVisible();
      await day.press("ArrowRight");
      await page.keyboard.press("Enter");
      await expect(date).toHaveValue("29/02/2028");
      await expect(trigger).toBeFocused();
      await trigger.click();
      await calendar
        .getByRole("button", { name: /29 de fevereiro de 2028/ })
        .press("Escape");
      await expect(calendar).toHaveCount(0);
      await expect(form).toBeVisible();
    });

    test("month picker changes the overview period", async ({ page }) => {
      const {unitId} = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
      await page.goto(`/financeiro?unidade=${unitId}&mes=2026-10`);
      const open = page.getByRole("button", {name: "Abrir calendário de período"});
      if (width === 390) await open.tap(); else await open.click();
      const months = page.getByRole("dialog", {name: "Escolher mês"});
      await expect(months.getByRole("button", {name: "Outubro de 2026"})).toHaveAttribute("aria-pressed", "true");
      await months.getByRole("button", {name: "Ano anterior"}).click();
      await months.getByRole("button", {name: "Fevereiro de 2025"}).click();
      await expect(page).toHaveURL(/mes=2025-02/);
      await expect(page.getByLabel("Período", {exact: true})).toHaveValue("02/2025");
    });

    test("period applies two calendar dates only after confirmation", async ({
      page,
    }) => {
      const { unitId } = JSON.parse(
        readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"),
      );
      const url = `/financeiro/lancamentos?unidade=${unitId}&mes=2026-10&dateFrom=2026-10-01&dateTo=2026-10-02`;
      await page.goto(url);
      const trigger = page.getByRole("button", { name: /^Período:/ });
      await trigger.click();
      const dialog = page.getByRole("dialog", {
        name: "Período dos lançamentos",
      });
      await expect(dialog.getByRole("grid")).toHaveCount(width === 390 ? 1 : 2);
      await dialog
        .getByRole("button", { name: /30 de outubro de 2026/ })
        .click();
      await expect(
        dialog.getByRole("button", { name: "Aplicar" }),
      ).toBeDisabled();
      if (width === 390)
        await dialog.getByRole("button", { name: "Próximo mês" }).click();
      await dialog
        .getByRole("button", { name: /, 2 de novembro de 2026/ })
        .click();
      await expect(dialog.getByLabel("Data final")).toHaveValue("02/11/2026");
      await expect(page).toHaveURL(new RegExp("dateTo=2026-10-02"));
      await dialog.getByRole("button", { name: "Aplicar" }).click();
      await expect(page).toHaveURL(/dateFrom=2026-10-30/);
      await expect(page).toHaveURL(/dateTo=2026-11-02/);
      await trigger.click();
      await dialog
        .getByRole("button", { name: /31 de outubro de 2026/ })
        .click();
      await dialog.getByRole("button", { name: "Fechar modal" }).click();
      await expect(trigger).toContainText("30/10 a 02/11/2026");
    });
  });
}

test("long category lists support accent-insensitive local search and selection", async ({
  page,
}) => {
  const { unitId } = JSON.parse(
    readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"),
  );
  const context = `?unidade=${unitId}&mes=2026-10`;
  await page.goto("/financeiro/lancamentos" + context + "&novo=entrada");
  const category = page.getByRole("combobox", {
    name: "Categoria",
    exact: true,
  });
  const initial = await category.locator("option").count();
  await page.goto("/financeiro/configuracoes" + context);
  await page.getByRole("button", { name: "Categorias", exact: true }).click();
  const prefix = "Doação piloto " + Date.now();
  for (let i = 0; i < Math.max(1, 9 - initial); i++) {
    await page.getByRole("button", { name: "Novo cadastro" }).click();
    const form = page.getByRole("dialog");
    await form.getByLabel("Nome", { exact: true }).fill(prefix + " " + i);
    await form.getByLabel("Natureza").selectOption("INCOME");
    await form.getByRole("button", { name: "Salvar cadastro" }).click();
    await expect(form).toHaveCount(0);
  }
  await page.goto("/financeiro/lancamentos" + context + "&novo=entrada");
  await category.click();
  const search = page.getByRole("combobox", { name: "Buscar em Categoria" });
  await search.fill("sem correspondência");
  await expect(
    page.getByRole("status").filter({ hasText: "Nenhuma opção encontrada." }),
  ).toBeVisible();
  await search.fill(prefix.replace("Doação", "doacao") + " 0");
  await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(1);
  await search.press("Enter");
  await expect(category.locator("option:checked")).toHaveText(prefix + " 0");
});

test("Escape during calendar loading returns to the entry", async ({
  page,
}) => {
  const { unitId } = JSON.parse(
    readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"),
  );
  await page.goto(`/financeiro/lancamentos?unidade=${unitId}&mes=2026-10`);
  await page.getByRole("button", { name: "Nova entrada", exact: true }).click();
  const entry = page.getByRole("dialog", { name: "Nova entrada" });
  const trigger = entry.getByRole("button", {
    name: "Abrir calendário de data",
  });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/_next/static/chunks/*.js*", async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await trigger.click();
    await expect(entry.getByText("Abrindo calendário…")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await expect(
      entry.getByRole("dialog", { name: "Escolher data" }),
    ).toHaveCount(0);
  } finally {
    release();
  }
});

for (const field of ["Período", "Mês de referência"]) {
  test(`first opening of ${field} keeps the screen visible with pending scripts`, async ({ page }) => {
    const { unitId } = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
    const entry = field === "Mês de referência";
    await page.goto(`/financeiro${entry ? "/lancamentos" : ""}?unidade=${unitId}&mes=2026-10`);
    await page.reload();
    if (entry) await page.getByRole("button", { name: "Nova entrada", exact: true }).click();
    const container = entry ? page.getByRole("dialog", { name: "Nova entrada" }) : page.getByRole("banner");
    const input = container.getByLabel(field, { exact: true });
    const initial = await input.inputValue();
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/_next/static/chunks/*.js*", async route => {
      await pending;
      await route.continue();
    });
    try {
      await container.getByRole("button", { name: `Abrir calendário de ${field.toLowerCase()}` }).click();
      await expect(input).toBeVisible();
      await expect(container.getByRole("dialog", { name: "Escolher mês" }).getByRole("button", {name: "Ano anterior"})).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(input).toHaveValue(initial);
    } finally {
      release();
    }
  });
}

for (const width of [320, 390, 1280]) {
  test(`congregation options use the available space at ${width}px`, async ({page}) => {
    const {unitId} = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
    await page.setViewportSize({width, height: 844});
    await page.goto(`/financeiro?unidade=${unitId}&mes=2026-10`);
    // Opening the picker also mounts its searchable combobox.
    const field = page.getByRole("banner").getByRole("combobox", {name: "Congregação"}).and(page.locator("select"));
    await field.click();
    const list = page.getByRole("listbox", {name: "Congregação"});
    await expect(list).toBeVisible();
    const anchor = (await field.boundingBox())!;
    const panel = (await list.boundingBox())!;
    if (width === 1280) {
      expect(anchor.width).toBeGreaterThanOrEqual(320);
    } else {
      // Below 375px the period moves to its own row. Otherwise the field
      // consumes the space left by an 11.75rem period and its 12px gap.
      const available = await field.evaluate(el => {
        const rootFont = parseFloat(getComputedStyle(document.documentElement).fontSize);
        const bar = el.closest(".finance-context")!;
        return bar.clientWidth - (window.innerWidth < 375 ? 0 : 11.75 * rootFont + 12);
      });
      expect(anchor.width).toBeCloseTo(available, 0);
    }
    expect(panel.width).toBeGreaterThan(anchor.width);
    expect(panel.x).toBeGreaterThanOrEqual(0);
    expect(panel.x + panel.width).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
