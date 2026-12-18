import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import ExcelJS from "exceljs";
import { PDFDocument } from "pdf-lib";

type Fixture = {
  unitId: string;
  query: string;
  expectedUnit: string;
  congregacoes: number[];
  regionais: number[];
};

test.use({ serviceWorkers: "block" });
test.beforeEach(() => {
  test.skip(!process.env.E2E_ADMIN_REFINEMENTS || !process.env.E2E_STORAGE_STATE ||
    !/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.E2E_BASE_URL ?? ""), "Requer laboratório administrativo isolado.");
});

function fixture(): Fixture {
  return JSON.parse(readFileSync(process.env.E2E_ADMIN_REFINEMENTS!, "utf8"));
}

async function finance(page: Page, search = "") {
  await page.goto(`/financeiro/lancamentos?unidade=${fixture().unitId}&mes=2026-12&direction=INCOME${search}`);
  await expect(page.locator('input[name="search"]:visible')).toBeVisible();
}

for (const width of [1366, 393]) {
  const mobile = width < 760;
  test.describe(`refinamentos em ${width}px`, () => {
    test.use({ viewport: { width, height: 800 }, hasTouch: mobile });

    test("limpa a pesquisa de membros uma vez e abre a ficha sem acionar o menu", async ({ page }) => {
      await page.goto("/membros?sort=code&search=SemResultadoTeste");
      const field = page.getByRole("textbox", { name: "Pesquisar membros", exact: true });
      await expect(field).toHaveValue("SemResultadoTeste");
      let reads = 0;
      page.on("request", r => { if (r.headers()["next-action"]) reads++; });
      await field.press("End");
      await field.press("Backspace");
      expect(reads).toBe(0);
      await field.fill("");
      const row = mobile ? page.getByRole("button", { name: /^Ver ficha de / }).first() : page.locator("tbody tr:visible").first();
      await expect(row).toBeVisible();
      expect(new URL(page.url()).search).toBe("?sort=code");
      expect(reads).toBe(1);
      await field.fill("rascunho");
      await field.fill("");
      expect(reads).toBe(1);
      if (!mobile) {
        await row.getByTitle("Outras ações").click();
        await expect(page.getByRole("dialog", { name: "Ficha do membro" })).toHaveCount(0);
        await page.keyboard.press("Escape");
        await row.locator("td").first().click();
      } else await row.tap();
      await expect(page.getByRole("dialog", { name: "Ficha do membro" })).toBeVisible();
    });

    test("limpa lançamentos preservando período, movimento e unidade", async ({ page }) => {
      await finance(page, "&search=Texto");
      const input = page.locator('input[name="search"]:visible');
      await input.fill("Tex");
      expect(new URL(page.url()).searchParams.get("search")).toBe("Texto");
      await input.fill(" ");
      await page.waitForURL(url => !url.searchParams.has("search"));
      await expect(input).toHaveValue("");
      const query = new URL(page.url()).searchParams;
      expect(query.get("unidade")).toBe(fixture().unitId);
      expect(query.get("direction")).toBe("INCOME");
      expect(query.get("mes")).toBe("2026-12");
      await input.fill("Nova busca");
      await input.press("Enter");
      await page.waitForURL(url => url.searchParams.get("search") === "Nova busca");
      await page.getByRole("button", { name: "Limpar busca", exact: true }).click();
      await page.waitForURL(url => !url.searchParams.has("search"));
    });

    test("recebido de congregação usa espera, seleção e troca sem gravar", async ({ page }) => {
      const { query, expectedUnit } = fixture();
      await finance(page);
      await page.getByRole("button", { name: mobile ? "Entrada" : "Nova entrada", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Nova entrada" });
      await dialog.getByRole("combobox", { name: /Identificação/ }).selectOption("CONGREGATION");
      const name = dialog.getByLabel("Nome da congregação", { exact: true });
      let requests = 0;
      page.on("request", r => { if (r.headers()["next-action"]) requests++; });
      await name.fill(query.slice(0, 2));
      await page.waitForTimeout(360);
      expect(requests).toBe(0);
      await name.fill(query);
      const option = dialog.getByRole(mobile ? "button" : "option", { name: expectedUnit, exact: true });
      await expect(option).toBeVisible();
      expect(requests).toBe(1);
      // A click can arrive just after the automatic result, especially during drawer animation.
      await dialog.getByRole("button", { name: "Buscar congregação" }).click();
      await name.press("Enter");
      await expect(option).toBeVisible();
      expect(requests).toBe(1);
      if (mobile) {
        await page.setViewportSize({ width: 320, height: 460 });
        await expect(option).toBeInViewport();
        await option.tap();
      } else {
        await name.press("ArrowDown");
        await expect(option).toHaveAttribute("aria-selected", "true");
        await name.press("Enter");
      }
      await expect(dialog.locator(".finance-selected-person")).toContainText(expectedUnit);
      await dialog.getByRole("button", { name: mobile ? "Remover congregação selecionada" : "Trocar congregação" }).click();
      await expect(name).toHaveValue("");
      await name.fill(query);
      await name.press("Enter");
      await expect(option).toBeVisible();
      await page.waitForTimeout(350);
      expect(requests).toBe(2);
      await name.press("Escape");
      await expect(option).toHaveCount(0);
      await expect(dialog).toBeVisible();
    });

    for (const [path, title] of [["regionais", "Detalhes da Regional"], ["congregacoes", "Detalhes da Congregação"], ["cargos", "Detalhes do Cargo"]]) {
      test(`abre detalhes de ${path} e preserva as ações`, async ({ page }) => {
        await page.goto("/estrutura-eclesiastica/" + path);
        const item = mobile ? page.locator("article:visible").filter({ has: page.locator("[data-row-details]") }).first()
          : page.locator("tbody tr:visible").first();
        await expect(item).toBeVisible();
        await expect(page.getByText("Carregando cargos…", { exact: true })).toHaveCount(0);
        const actions = item.getByRole("button", { name: /^Outras ações/ });
        // The menu intentionally closes on scroll. Settle the viewport before opening it.
        await actions.scrollIntoViewIfNeeded();
        await expect(actions).toBeInViewport();
        await actions.evaluate(async button => {
          let top = button.getBoundingClientRect().top;
          let since = performance.now();
          while (performance.now() - since < 120) {
            await new Promise(requestAnimationFrame);
            const current = button.getBoundingClientRect().top;
            if (current !== top) since = performance.now();
            top = current;
          }
        });
        if (mobile) await actions.tap();
        else await actions.click();
        await expect(page.getByRole("menu")).toBeVisible();
        await expect(page.getByRole("dialog")).toHaveCount(0);
        await page.keyboard.press("Escape");
        await expect(actions).toBeFocused();
        if (mobile) await item.locator("strong").first().tap();
        else await item.locator("td").first().click();
        const dialog = page.getByRole("dialog", { name: title });
        await expect(dialog).toBeVisible();
        await dialog.getByLabel("Fechar modal").click();
        await item.locator("[data-row-details]").press("Enter");
        await expect(dialog).toBeVisible();
      });
    }
  });
}

for (const path of ["regionais", "congregacoes"] as const) {
  test(`ranking de ${path} confere com os totais independentes em todas as páginas e no relatório`, async ({ page }) => {
    await page.goto("/estrutura-eclesiastica/" + path);
    const isRegion = path === "regionais";
    if (!isRegion) await page.getByRole("combobox", { name: "Filtrar por tipo" }).selectOption("CONGREGATION");
    await page.getByRole("combobox", { name: "Ordenar resultados" }).selectOption("MEMBERS_DESC");
    await expect(page.getByRole("columnheader", { name: "Membros", exact: true })).toBeVisible();
    const expected = fixture()[path];
    const cells = page.locator("tbody tr:visible td:nth-child(4)");
    const counts: number[] = [];
    for (let i = 0; i < expected.length; i += 20) {
      if (i) await page.getByRole("button", { name: "Próxima página", exact: true }).click();
      counts.push(...(await cells.allTextContents()).map(Number));
    }
    expect(counts).toEqual(expected);
    await page.getByRole("button", { name: "Relatório", exact: true }).click();
    const modal = page.getByRole("dialog");
    await modal.getByRole("combobox", { name: /Filtros/ }).selectOption("FILTERED");
    for (const format of ["xlsx", "pdf"]) {
      await modal.getByRole("combobox", { name: /Formato/ }).selectOption(format);
      const download = page.waitForEvent("download");
      await modal.getByRole("button", { name: format === "xlsx" ? "Baixar Excel" : "Baixar PDF" }).click();
      const file = await download;
      expect(file.suggestedFilename()).toMatch(new RegExp("[.]" + format + "$"));
      const bytes = readFileSync(await file.path());
      expect(bytes.length).toBeGreaterThan(1000);
      if (format === "xlsx") {
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(bytes as never);
        const sheet = workbook.worksheets[0];
        expect(sheet.rowCount).toBe(6 + expected.length);
        expect(expected.map((_, i) => sheet.getRow(i + 7).getCell(isRegion ? 4 : 3).value)).toEqual(expected);
      } else expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThan(0);
    }
  });
}

test("uma resposta atrasada não reaplica a pesquisa apagada", async ({ page }) => {
  await finance(page);
  const input = page.locator('input[name="search"]:visible');
  const waiting = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  await page.route("**/financeiro/lancamentos**", async route => {
    const request = route.request();
    if (new URL(request.url()).searchParams.get("search") === "Atrasada" && request.headers().rsc) {
      waiting.resolve();
      await release.promise;
    }
    await route.continue();
  });
  try {
    await input.fill("Atrasada");
    await input.press("Enter");
    await waiting.promise;
    await input.fill("");
  } finally { release.resolve(); }
  await expect(page.locator(".finance-transaction-results:visible")).toHaveAttribute("aria-busy", "false");
  await expect(input).toHaveValue("");
  expect(new URL(page.url()).searchParams.has("search")).toBe(false);
});

test("congregação descarta respostas antigas e aceita dois caracteres com a lupa", async ({ page }) => {
  await finance(page);
  await page.getByRole("button", { name: "Nova entrada", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Nova entrada" });
  await dialog.getByRole("combobox", { name: /Identificação/ }).selectOption("CONGREGATION");
  const name = dialog.getByLabel("Nome da congregação", { exact: true });
  const waiting = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  let requests = 0;
  await page.route("**/financeiro/lancamentos**", async route => {
    if (route.request().headers()["next-action"] && ++requests === 1) {
      waiting.resolve();
      await release.promise;
    }
    await route.continue();
  });
  try {
    await name.fill(fixture().query);
    await waiting.promise;
    await name.fill("zz");
    await dialog.getByRole("button", { name: "Buscar congregação", exact: true }).click();
  } finally { release.resolve(); }
  await expect(dialog.getByText("Nenhuma congregação encontrada.")).toBeVisible();
  await expect(dialog.locator("[data-member-option]")).toHaveCount(0);
  expect(requests).toBe(2);
});

test("ordenação fica acessível no tablet e exibe o total no cartão móvel", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/estrutura-eclesiastica/congregacoes");
  const sort = page.getByRole("combobox", { name: "Ordenar resultados" });
  await expect(sort).toBeInViewport({ ratio: 1 });
  await sort.click();
  await page.getByRole("listbox").getByRole("option", { name: "Membros — Maior ao menor" }).click();
  await expect(page.getByRole("columnheader", { name: "Membros" })).toBeVisible();
  await page.setViewportSize({ width: 393, height: 740 });
  const card = page.locator("article:visible").filter({ has: page.locator("[data-row-details]") }).first();
  await expect(card.getByText("Membros", { exact: true })).toBeVisible();
  await expect(card.locator("dd").last()).toHaveText(/^\d+$/);
});

test("limpar membros durante uma busca pendente mantém a lista restaurada", async ({ page }) => {
  await page.goto("/membros");
  const input = page.getByRole("textbox", { name: "Pesquisar membros" });
  const rows = page.locator("tbody tr:visible");
  await expect(rows).toHaveCount(20);
  const waiting = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  let calls = 0;
  await page.route("**/membros**", async route => {
    if (route.request().headers()["next-action"] && ++calls === 1) {
      waiting.resolve();
      await release.promise;
    }
    await route.continue();
  });
  try {
    await input.fill("SemResultadoTeste");
    await input.press("Enter");
    await waiting.promise;
    await input.clear();
  } finally { release.resolve(); }
  await expect(rows).toHaveCount(20);
  expect(calls).toBe(2);
  expect(new URL(page.url()).searchParams.has("search")).toBe(false);
});
