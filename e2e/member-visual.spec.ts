import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import ExcelJS from "exceljs";
import { PDFDocument } from "pdf-lib";
const fixture = process.env.E2E_MEMBER_REPORT_FIXTURE
  ? JSON.parse(readFileSync(process.env.E2E_MEMBER_REPORT_FIXTURE, "utf8"))
  : null;
async function openMember(page: Page) {
  await page.goto("/membros");
  await page
    .getByRole("button", { name: /^Ver ficha(?: de .+)?$/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Ficha do membro",
    exact: true,
  });
  await expect(
    dialog.getByRole("heading", { name: "Ana de Teste", exact: true }),
  ).toBeVisible();
  return dialog;
}
test.describe("ajustes de membros", () => {
  test.skip(
    !fixture || !process.env.E2E_STORAGE_STATE,
    "Requer os dados fictícios locais de member-visual-local.",
  );
  test("total inclui arquivados, inicia em ativos e preserva filtros", async ({
    page,
  }, info) => {
    await page.goto("/membros");
    const summary = page.getByRole("region", {
      name: "Resumo dos membros",
      exact: true,
    });
    await expect(summary).toContainText("33Total de Cadastros");
    await expect(summary).toContainText("31Ativos");
    await expect(summary).toContainText("1Inativos");
    await expect(summary).toContainText("1Arquivados");
    expect(await summary.locator(":scope > *").count()).toBe(4);
    await expect(
      page.getByRole("columnheader", { name: "WhatsApp", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("columnheader", { name: "Tipo", exact: true }),
    ).toHaveCount(0);
    const advanced = page.getByRole("button", { name: "Filtros avançados" });
    await expect(advanced).toHaveAttribute("aria-expanded", "false");
    const basicFilters = page.getByRole("combobox");
    await expect(basicFilters.nth(0)).toHaveAccessibleName(
      "Situação dos membros",
    );
    await expect(basicFilters.nth(1)).toHaveAccessibleName("Regional");
    await expect(basicFilters.nth(2)).toHaveAccessibleName("Congregação");
    const status = page.getByRole("combobox", { name: "Situação dos membros" });
    await expect(status).toHaveValue("ACTIVE");
    await status.selectOption("");
    await expect(page).toHaveURL(/status=/);
    await page.reload();
    await expect(advanced).toHaveAttribute("aria-expanded", "false");
    await expect(status).toHaveValue("");
    await advanced.click();
    const archive = page
      .locator("select")
      .filter({ has: page.locator('option[value="archived"]') });
    await archive.selectOption("archived");
    await expect(
      page.getByText("ARQUIVADO_TESTE", { exact: true }).first(),
    ).toBeVisible();
    await page.screenshot({
      animations: "disabled",
      path: info.outputPath("arquivados.png"),
    });
    await page.goto(`/membros?role=${fixture.role}`);
    await expect(advanced).toHaveAttribute("aria-expanded", "true");
    await expect(
      page.getByRole("combobox", { name: "Cargo", exact: true }),
    ).toHaveValue(fixture.role);
    await page
      .getByRole("button", { name: "Limpar filtros da listagem de membros" })
      .click();
    await expect(advanced).toHaveAttribute("aria-expanded", "false");
    await expect(status).toHaveValue("ACTIVE");
  });
  test("preserva a última busca, o foco, a URL e a paginação", async ({ page }) => {
    await page.goto("/membros?page=2");
    await expect(page.getByText("Página 2 de 2 · 31 registro(s)")).toBeVisible();
    const search = page.getByRole("textbox", { name: "Pesquisar membros" });
    await search.fill("Membro de Teste");
    await search.press("Enter");
    await search.fill("Ana de Teste");
    await search.press("Enter");
    await expect(search).toBeFocused();
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(page.locator("tbody tr")).toContainText("Ana de Teste");
    await expect(page.getByText("Página 1 de 1 · 1 registro(s)")).toBeVisible();
    await expect(search).toBeFocused();
    const url = new URL(page.url());
    expect(url.searchParams.get("search")).toBe("Ana de Teste");
    expect(url.searchParams.has("page")).toBe(false);
    await page.reload();
    await expect(search).toHaveValue("Ana de Teste");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    const requests: string[] = [];
    page.on("request", request => {
      const url = new URL(request.url());
      if (request.method() === "POST" && url.pathname === "/membros") requests.push(url.searchParams.get("search") ?? "");
    });
    const submit = page.getByRole("button", { name: "Buscar membros", exact: true });
    await search.fill(" A ");
    await expect(submit).toBeDisabled();
    await search.press("Enter");
    await search.fill("Membro");
    await page.waitForTimeout(550); // Supera o debounce anterior.
    await expect(page.locator("tbody tr")).toHaveCount(1);
    expect(requests).toEqual([]);
    await search.fill(" An ");
    await submit.click();
    await expect(page).toHaveURL(/search=An(?:&|$)/);
    await expect(page.locator("tbody tr")).toContainText("Ana de Teste");
    await page.getByRole("button", { name: "Limpar pesquisa" }).click();
    await expect(search).toHaveValue("");
    await expect(page.getByText("Página 1 de 2 · 31 registro(s)")).toBeVisible();
    expect(requests).toEqual(["An", ""]);
    await page.getByRole("button", { name: "Próxima", exact: true }).click();
    await expect(page.locator("tbody tr")).toHaveCount(11);
    await expect(page.getByText("Página 2 de 2 · 31 registro(s)")).toBeVisible();
  });

  test("a paginação desktop aparece junto com o resultado da busca", async ({ page }) => {
    await page.goto("/membros");
    const pagination = page.locator('main footer:has(button[aria-label="Próxima"])');
    const results = pagination.locator("..");
    await expect(page.locator("tbody tr")).toHaveCount(20);
    await expect(pagination).toBeVisible();
    const resultsHeight = () => results.evaluate(element => Math.round(element.getBoundingClientRect().height));
    const initialHeight = await resultsHeight();

    let request = Promise.withResolvers<void>();
    await page.route("**/membros*", async route => {
      if (route.request().method() === "POST") await request.promise;
      await route.continue();
    });
    const search = page.getByRole("textbox", { name: "Pesquisar membros" });
    async function searchWithDelayedResults(term: string) {
      const previousHeight = await resultsHeight();
      request = Promise.withResolvers<void>();
      try {
        await search.fill(term);
        await search.press("Enter");
        await expect(page.getByRole("status", { name: "Carregando membros" })).toBeVisible();
        await expect(pagination).toBeHidden();
        expect(await resultsHeight()).toBe(previousHeight);
      } finally {
        request.resolve();
      }
    }
    await searchWithDelayedResults("Ana de Teste");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(pagination).toBeVisible();
    expect(await resultsHeight()).toBeLessThan(initialHeight);
    await searchWithDelayedResults("Sem resultado de teste");
    await expect(page.getByText("Nenhum membro encontrado")).toBeVisible();
    await expect(pagination).toBeVisible();
    await expect(search).toBeFocused();
  });

  for (const width of [1280, 390]) {
    test(`preenche a lista e volta ao início ao paginar a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      if (width === 390) await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/membros");
      const list = page.getByRole("region", { name: "Lista de membros", exact: true });
      const next = list.getByRole("button", { name: "Próxima" });
      await expect(next).toBeEnabled();
      await next.scrollIntoViewIfNeeded();
      const previousHeight = (await list.boundingBox())!.height;
      const pageChange = Promise.withResolvers<void>();
      await page.route("**/membros*", async route => {
        if (route.request().method() === "POST") await pageChange.promise;
        await route.continue();
      });
      try {
        await next.click();
        const skeleton = list.getByRole("status", { name: "Carregando membros" });
        await expect(skeleton.locator(":scope > div")).toHaveCount(20);
        const columns = skeleton.locator("header > span:visible");
        const firstRow = skeleton.locator(":scope > div").first();
        await expect(columns).toHaveCount(width === 390 ? 0 : 6);
        await expect(firstRow.locator(":scope > :visible")).toHaveCount(width === 390 ? 2 : 6);
        if (width === 1280) {
          await expect(firstRow.locator(":scope > div:last-child > span")).toHaveCount(3);
          await expect(firstRow.locator(":scope > div:first-child > span")).toHaveCSS("width", "36px");
          await expect(skeleton.locator("footer > div > span:visible")).toHaveCount(3);
        }
        const geometry = await skeleton.evaluate(el => {
          const bounds = el.parentElement!.getBoundingClientRect();
          return { height: bounds.height, gapBelow: bounds.bottom - el.lastElementChild!.getBoundingClientRect().bottom };
        });
        expect(Math.abs(previousHeight - geometry.height)).toBeLessThan(2);
        expect(Math.abs(geometry.gapBelow)).toBeLessThan(3);
        await expect(list).toBeFocused();
        await expect.poll(() => list.evaluate(el => Math.round(el.getBoundingClientRect().top))).toBeCloseTo(96, 0);
      } finally {
        pageChange.resolve();
      }
      await expect(next).toBeDisabled();
      const previous = list.getByRole("button", { name: "Anterior" });
      await expect(previous).toBeEnabled();
      await previous.click();
      await expect(next).toBeEnabled();
      await expect.poll(() => list.evaluate(el => Math.round(el.getBoundingClientRect().top))).toBeCloseTo(96, 0);
    });
  }

  test("libera a rolagem ao sair de Membros com a ficha e o editor de cargo abertos", async ({ page }) => {
    await page.goto("/membros/aniversariantes");
    await page.getByRole("link", { name: "Listagem", exact: true }).click();
    const overflow = () => page.evaluate(() => [
      document.documentElement.style.overflow,
      document.body.style.overflow,
      document.body.style.paddingRight,
    ]);
    const original = await overflow();
    await page.getByRole("row", { name: /Ana de Teste 00001/ })
      .getByRole("button", { name: "Ver ficha" }).click();
    const details = page.getByRole("dialog", { name: "Ficha do membro", exact: true });
    await details.locator("details summary").click();
    await details.getByRole("button", { name: "Editar Cargo" }).click();
    await expect(page.getByRole("dialog", { name: "Editar Cargo" })).toBeVisible();
    await expect.poll(async () => (await overflow()).slice(0, 2)).toEqual(["hidden", "hidden"]);

    await page.goBack();
    await expect(page).toHaveURL(/\/membros\/aniversariantes$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect.poll(overflow).toEqual(original);
  });

  test("detalhes completos, cargos sanfona e histórico legível com altura estável", async ({
    page,
  }, info) => {
    const dialog = await openMember(page);
    await dialog.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
    const height = (await dialog.boundingBox())!.height;
    for (const field of [
      "Nacionalidade",
      "Naturalidade / UF",
      "Profissão",
      "Escolaridade",
      "Matrícula",
    ])
      await expect(dialog.getByText(field, { exact: true })).toBeVisible();
    const roles = dialog.locator("details");
    await expect(roles).not.toHaveAttribute("open", "");
    await expect(roles.locator("summary")).toContainText("Cargo");
    await expect(roles.locator("summary")).not.toContainText("Cargos");
    await expect(
      roles.locator("summary").getByText("Diaconisa", { exact: true }),
    ).toBeVisible();
    await roles.locator("summary").click();
    await expect(
      dialog.getByRole("button", { name: "Editar Cargo", exact: true }),
    ).toBeVisible();
    await page.screenshot({
      animations: "disabled",
      path: info.outputPath("dados-desktop.png"),
    });
    await dialog
      .getByRole("button", { name: "Histórico eclesiástico" })
      .click();
    await expect(
      dialog.getByText("Missionária", { exact: false }).first(),
    ).toBeVisible();
    await expect(
      dialog.getByText("Diaconisa", { exact: false }).first(),
    ).toBeVisible();
    await expect(
      dialog.getByText(/Recebimento atualizado: Batismo/),
    ).toBeVisible();
    await expect(dialog).not.toContainText("BAPTISM");
    expect(
      Math.abs((await dialog.boundingBox())!.height - height),
    ).toBeLessThan(1);
    await page.screenshot({
      animations: "disabled",
      path: info.outputPath("historico-desktop.png"),
    });
    await dialog
      .getByRole("button", { name: "Financeiro", exact: true })
      .click();
    await expect(dialog.getByText("Entradas", { exact: true })).toBeVisible();
    expect(
      Math.abs((await dialog.boundingBox())!.height - height),
    ).toBeLessThan(1);
  });
  test("financeiro consulta todas as páginas e exporta PDF e Excel do período", async ({
    page,
  }, info) => {
    const dialog = await openMember(page);
    await dialog
      .getByRole("button", { name: "Financeiro", exact: true })
      .click();
    await expect(
      dialog.getByText("Todo o período · 25 lançamento(s)", { exact: true }),
    ).toBeVisible();
    await expect(dialog.getByText(/R\$\s*240,00/)).toBeVisible();
    const summary = dialog.getByRole("region", {
      name: "Resumo financeiro do membro",
    });
    await expect(summary.locator("article")).toHaveCount(3);
    for (const label of ["Entradas", "Saídas", "Cancelados"]) {
      const card = summary.locator("article").filter({ hasText: label });
      await expect(card.locator("svg")).toBeVisible();
    }
    await expect(summary).not.toContainText("Não confirmados");
    const fullPeriodSummary = await summary.innerText();
    await expect(dialog.locator("tbody tr")).toHaveCount(20);
    await expect(
      dialog.getByText("Entrada", { exact: true }).first(),
    ).toHaveCSS("background-color", "rgb(231, 248, 239)");
    await expect(
      dialog.getByText("Confirmado", { exact: true }).first(),
    ).toHaveCSS("background-color", "rgb(231, 248, 239)");
    await dialog.getByRole("button", { name: "Próxima", exact: true }).click();
    await expect(dialog.locator("tbody tr")).toHaveCount(5);
    await expect(summary).toHaveText(fullPeriodSummary, { useInnerText: true });
    await expect(dialog.getByText("Todo o período · 25 lançamento(s)")).toBeVisible();
    for (const format of ["Excel", "PDF"]) {
      const promise = page.waitForEvent("download");
      await dialog.getByRole("button", { name: format, exact: true }).click();
      const download = await promise;
      const bytes = await readFile((await download.path())!);
      if (format === "Excel") {
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(bytes as unknown as ExcelJS.Buffer);
        const sheet = wb.worksheets[0];
        expect(sheet.rowCount - 7).toBe(25);
        expect(JSON.stringify(sheet.getSheetValues())).not.toMatch(
          /OUTRA_IGREJA|SEGREDO_PASTORAL/,
        );
      } else
        expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThan(
          1,
        );
      await download.saveAs(
        info.outputPath(`financeiro.${format === "Excel" ? "xlsx" : "pdf"}`),
      );
    }
    await page.screenshot({
      animations: "disabled",
      path: info.outputPath("financeiro-desktop.png"),
    });
    await dialog.getByLabel("Data inicial", { exact: true }).fill("2026-11-02");
    await dialog.getByRole("button", { name: "Aplicar filtros" }).click();
    await expect(
      dialog.getByText("Nenhum lançamento encontrado para o período."),
    ).toBeVisible();
  });
  test("extrato na retomada conserva página e filtros em edição", async ({ page }) => {
    const dialog = await openMember(page);
    await dialog.getByRole("button", { name: "Financeiro", exact: true }).click();
    await expect(dialog.locator("tbody tr")).toHaveCount(20);
    await dialog.getByRole("button", { name: "Próxima", exact: true }).click();
    await expect(dialog.locator("tbody tr")).toHaveCount(5);
    const date = dialog.getByLabel("Data inicial", { exact: true });
    await date.fill("2026-11-02");
    const refreshed = page.waitForResponse(r => Boolean(r.request().headers()["next-action"]) && r.ok());
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await refreshed;
    await expect(dialog.locator("tbody tr")).toHaveCount(5);
    await expect(date).toHaveValue("02/11/2026");
    await expect(dialog.getByText("Todo o período · 25 lançamento(s)", { exact: true })).toBeVisible();
  });
  test("exportação financeira mostra carregamento no botão acionado e permite tentar novamente", async ({
    page,
  }) => {
    const dialog = await openMember(page);
    await dialog
      .getByRole("button", { name: "Financeiro", exact: true })
      .click();
    const pdf = dialog.getByRole("button", { name: "PDF", exact: true });
    const excel = dialog.getByRole("button", { name: "Excel", exact: true });
    await expect(pdf).toBeEnabled();
    await expect(
      dialog.getByRole("heading", {
        name: "Financeiro do membro",
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(
      dialog.getByText(
        "Consulta dos lançamentos vinculados nas unidades autorizadas.",
        { exact: true },
      ),
    ).toHaveCount(0);
    await expect(dialog.locator("form")).toHaveCSS("margin-top", "20px");
    await expect(dialog.locator("form")).toHaveCSS("margin-bottom", "20px");
    for (const [active, other] of [
      [pdf, excel],
      [excel, pdf],
    ]) {
      let release!: () => void;
      const pending = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route("**/api/members/finance/reports", async (route) => {
        await pending;
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ message: "Falha simulada na exportação." }),
        });
      });
      try {
        await active.click();
        await expect(active).toHaveAttribute("aria-busy", "true");
        await expect(active.locator("svg")).toHaveClass(/lucide-loader/);
        await expect(other).toHaveAttribute("aria-busy", "false");
        await expect(pdf).toBeDisabled();
        await expect(excel).toBeDisabled();
      } finally {
        release();
      }
      await expect(dialog.getByRole("alert")).toContainText(
        "Falha simulada na exportação.",
      );
      await expect(active).toHaveAttribute("aria-busy", "false");
      await expect(pdf).toBeEnabled();
      await expect(excel).toBeEnabled();
      await page.unroute("**/api/members/finance/reports");
    }
  });
  test("categoria filtra todas as páginas, totais e os dois formatos de exportação", async ({
    page,
    request,
  }, info) => {
    const dialog = await openMember(page);
    await dialog
      .getByRole("button", { name: "Financeiro", exact: true })
      .click();
    const category = dialog.getByRole("combobox", {
      name: "Categoria",
      exact: true,
    });
    await expect(category).toBeEnabled();
    await expect(category).toHaveValue("");
    expect(await category.locator("option").allTextContents()).not.toContain(
      "Categoria de outra igreja",
    );
    await category.selectOption(fixture.financeCategories.mission);
    await dialog
      .getByRole("button", { name: "Aplicar filtros", exact: true })
      .click();
    await expect(
      dialog.getByText(/22 lançamento\(s\).*Ofertas missionárias/),
    ).toBeVisible();
    await expect(dialog.getByText(/R\$\s*220,00/)).toBeVisible();
    await expect(dialog.locator("tbody tr")).toHaveCount(20);
    await dialog.getByRole("button", { name: "Próxima", exact: true }).click();
    await expect(dialog.locator("tbody tr")).toHaveCount(2);
    await category.selectOption(fixture.financeCategories.other);
    for (const format of ["Excel", "PDF"]) {
      const downloading = page.waitForEvent("download");
      const exporting = page.waitForRequest((r) =>
        r.url().endsWith("/api/members/finance/reports"),
      );
      await dialog.getByRole("button", { name: format, exact: true }).click();
      expect((await exporting).postDataJSON().filters.categoryId).toBe(
        fixture.financeCategories.mission,
      );
      const file = await downloading;
      const bytes = await readFile((await file.path())!);
      if (format === "Excel") {
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(bytes as unknown as ExcelJS.Buffer);
        const sheet = wb.worksheets[0];
        expect(sheet.rowCount - 7).toBe(22);
        expect(sheet.getCell("A4").value).toContain(
          "Categoria: Ofertas missionárias",
        );
        for (let row = 8; row <= sheet.rowCount; row++)
          expect(sheet.getCell(row, 3).value).toBe("Ofertas missionárias");
      } else
        expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThan(
          1,
        );
      await file.saveAs(
        info.outputPath(`categoria.${format === "Excel" ? "xlsx" : "pdf"}`),
      );
    }
    await dialog
      .getByRole("button", { name: "Aplicar filtros", exact: true })
      .click();
    await expect(dialog.locator("tbody tr")).toHaveCount(3);
    await expect(dialog.getByText(/R\$\s*20,00/)).toBeVisible();
    await dialog.getByLabel("Data inicial", { exact: true }).fill("2026-11-02");
    await dialog
      .getByRole("button", { name: "Aplicar filtros", exact: true })
      .click();
    await expect(
      dialog.getByText("Nenhum lançamento encontrado para o período."),
    ).toBeVisible();
    await expect(category).toHaveValue(fixture.financeCategories.other);
    for (const format of ["pdf", "xlsx"]) {
      const response = await request.post("/api/members/finance/reports", {
        data: {
          memberId: fixture.members[0],
          format,
          filters: { categoryId: fixture.financeCategories.foreign },
        },
      });
      expect(response.status()).toBe(404);
    }
  });
  test("exportação financeira respeita igreja e permissão", async ({
    request,
    playwright,
  }) => {
    const input = {
      memberId: fixture.members[33],
      format: "xlsx",
      filters: {},
    };
    expect(
      (
        await request.post("/api/members/finance/reports", { data: input })
      ).status(),
    ).toBe(404);
    const viewer = await playwright.request.newContext({
      baseURL: process.env.E2E_BASE_URL,
      storageState: fixture.sessions.viewer,
    });
    try {
      expect(
        (
          await viewer.post("/api/members/finance/reports", {
            data: { ...input, memberId: fixture.members[0] },
          })
        ).status(),
      ).toBe(403);
    } finally {
      await viewer.dispose();
    }
  });
  for (const mode of ["no cadastro", "na edição"]) {
    test(`Voltar e Próximo ficam lado a lado ${mode} com a sidebar aberta`, async ({ page }) => {
      await page.setViewportSize({ width: 1180, height: 780 });
      await page.addInitScript(() => localStorage.setItem("eclesias-sidebar-collapsed", "false"));
      await page.goto(mode === "no cadastro" ? "/membros/novo" : `/membros/${fixture.members[30]}/editar`);
      await expect(page.getByRole("button", { name: "Recolher sidebar" })).toBeVisible();
      if (mode === "no cadastro") await page.locator("#full_name:visible").fill("Pessoa de Teste");
      await page.getByRole("button", { name: "Próximo", exact: true }).click();
      await expect(page.getByRole("button", { name: "Voltar", exact: true })).toBeVisible();
      for (const width of [1180, 1280, 1440]) {
        await page.setViewportSize({ width, height: 780 });
        const bounds = await page.locator("form footer:visible").evaluate(footer => {
          const back = footer.querySelector('[aria-label="Voltar"]')!.getBoundingClientRect();
          const next = footer.querySelector("[data-step-action]")!.getBoundingClientRect();
          return { offset: next.top - back.top, gap: next.left - back.right, overflow: footer.scrollWidth - footer.clientWidth };
        });
        expect(bounds.offset).toBe(0);
        expect(bounds.gap).toBeGreaterThan(0);
        expect(bounds.overflow).toBe(0);
      }
    });
  }
  test("formulário tem dois tipos e revisão completa com controles padronizados", async ({
    page,
  }, info) => {
    await page.goto("/membros/novo");
    const name = page.getByRole("textbox", {
      name: "Nome completo *",
      exact: true,
    });
    await name.fill("Maria de Teste Visual");
    await expect(name).toHaveCSS("height", "52px");
    await expect(name).toHaveCSS("border-radius", "6px");
    await expect(name).toHaveCSS("font-weight", "400");
    await page
      .getByRole("textbox", { name: "Nacionalidade", exact: true })
      .fill("Brasileira");
    await page
      .getByRole("textbox", { name: "Profissão", exact: true })
      .fill("Professora");
    await page.screenshot({
      animations: "disabled",
      path: info.outputPath("formulario-desktop.png"),
    });
    await page.getByRole("button", { name: "Próximo", exact: true }).click();
    await page.getByRole("button", { name: "Próximo", exact: true }).click();
    await page.getByRole("button", { name: "Próximo", exact: true }).click();
    const type = page.getByRole("combobox", {
      name: "Tipo de cadastro *",
      exact: true,
    });
    expect(await type.locator("option").allTextContents()).toEqual([
      "Selecione uma opção",
      "Membro",
      "Criança",
    ]);
    await page
      .getByRole("combobox", { name: "Congregação *", exact: true })
      .selectOption(fixture.congregations[0]);
    await page.getByRole("button", { name: "Próximo", exact: true }).click();
    await page.getByRole("button", { name: "Próximo", exact: true }).click();
    await expect(
      page.getByText("Maria de Teste Visual", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Professora", { exact: true })).toBeVisible();
    await page.screenshot({
      animations: "disabled",
      path: info.outputPath("revisao-desktop.png"),
    });
  });
  test("detalhes e financeiro cabem no celular", async ({ page }, info) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const dialog = await openMember(page);
    await page.screenshot({
      animations: "disabled",
      path: info.outputPath("dados-mobile.png"),
    });
    const rect = (await dialog.boundingBox())!;
    expect(rect.x).toBeGreaterThanOrEqual(0);
    expect(rect.y + rect.height).toBeLessThanOrEqual(844);
    await dialog.getByRole("button", { name: "Seções da ficha" }).click();
    await dialog
      .getByRole("button", { name: "Financeiro", exact: true })
      .click();
    await expect(dialog.getByRole("region", { name: "Resumo financeiro do membro" })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      animations: "disabled",
      path: info.outputPath("financeiro-mobile.png"),
    });
  });
  test("eventos e entradas usam cartões com datas locais e paginação no celular", async ({ page }) => {
    test.skip(!fixture?.memberVisualEvent, "Requer os lançamentos e o evento fictícios de member-visual-local.");
    await page.setViewportSize({ width: 320, height: 568 });
    const dialog = await openMember(page);
    const menu = dialog.getByRole("button", { name: "Seções da ficha" });
    await menu.click();
    await dialog.getByRole("button", { name: "Eventos", exact: true }).click();
    const events = dialog.getByRole("list", { name: "Eventos do membro" });
    await expect(events.locator("strong")).toHaveText("Encontro de teste da ficha");
    await expect(events.locator("time")).toHaveText("01/11/2026");
    await menu.click();
    await dialog.getByRole("button", { name: "Financeiro", exact: true }).click();
    const cards = dialog.getByRole("list", { name: "Entradas do membro" });
    await expect(cards.getByRole("listitem")).toHaveCount(20);
    await expect(cards.locator("time").first()).toHaveText("01/11/26");
    await expect(dialog.getByRole("table")).toHaveCount(0);
    await dialog.getByRole("button", { name: "Próxima" }).click();
    await expect(cards.getByRole("listitem")).toHaveCount(5);
  });

  test("campos administrativos seguem o padrão em organização, eventos e configurações", async ({
    page,
  }, info) => {
    for (const [slug, title] of [
      ["regionais", "Nova Regional"],
      ["congregacoes", "Nova Congregação"],
      ["cargos", "Novo Cargo"],
    ]) {
      await page.goto(`/estrutura-eclesiastica/${slug}`);
      await page.getByRole("button", { name: "Novo cadastro" }).click();
      const dialog = page.getByRole("dialog", { name: title, exact: true });
      const field = dialog.getByRole("textbox").first();
      await expect(field).toHaveCSS("height", "52px");
      await expect(field).toHaveCSS("font-weight", "400");
      await field.fill("Exemplo visual");
      await expect(dialog).toHaveCSS("opacity", "1");
      await expect(dialog.locator("..")).toHaveCSS("opacity", "1");
      await page.screenshot({
        animations: "disabled",
        path: info.outputPath(`${slug}-campos.png`),
      });
    }
    await page.goto("/eventos/novo");
    await expect(
      page.getByRole("textbox", { name: "Nome do evento *", exact: true }),
    ).toHaveCSS("height", "52px");
    await page.screenshot({
      animations: "disabled",
      path: info.outputPath("eventos-campos.png"),
    });
    await page.goto("/configuracoes");
    await expect(
      page.getByRole("textbox", {
        name: "Nome da igreja ou campo",
        exact: true,
      }),
    ).toHaveCSS("height", "52px");
    await page.screenshot({
      animations: "disabled",
      path: info.outputPath("configuracoes-campos.png"),
    });
  });
  test("cadastro de congregação mantém a altura em todas as etapas", async ({
    page,
  }, info) => {
    for (const viewport of [
      { width: 1440, height: 1000 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto("/estrutura-eclesiastica/congregacoes");
      await page.getByRole("button", { name: "Novo cadastro" }).click();
      const dialog = page.getByRole("dialog", {
        name: "Nova Congregação",
        exact: true,
      });
      await dialog
        .getByRole("textbox", { name: "Nome da Congregação *", exact: true })
        .fill("Congregação de teste visual");
      await dialog
        .getByRole("combobox", { name: "Regional *", exact: true })
        .selectOption(fixture.regions[0]);
      await expect(dialog).toHaveCSS("opacity", "1");
      const height = (await dialog.boundingBox())!.height;
      for (const step of ["Pastor/Dirigente", "CEP", "Salvar Congregação"]) {
        await dialog
          .getByRole("button", { name: "Continuar", exact: true })
          .click();
        if (step === "Salvar Congregação") {
          await expect(
            dialog.getByRole("button", { name: step, exact: true }),
          ).toBeVisible();
        } else {
          await expect(
            dialog.getByRole("textbox", { name: step, exact: true }),
          ).toBeVisible();
        }
        const rect = (await dialog.boundingBox())!;
        expect(Math.abs(rect.height - height)).toBeLessThan(1);
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.y + rect.height).toBeLessThanOrEqual(viewport.height);
        await expect(
          dialog.getByRole("button", { name: "Voltar", exact: true }),
        ).toBeInViewport();
      }
      await page.screenshot({
        animations: "disabled",
        path: info.outputPath(`congregacao-revisao-${viewport.width}.png`),
      });
      await dialog.getByRole("button", { name: "Voltar", exact: true }).click();
      expect(
        Math.abs((await dialog.boundingBox())!.height - height),
      ).toBeLessThan(1);
      await dialog
        .getByRole("button", { name: "Cancelar", exact: true })
        .click();
    }
  });
  test("edição preserva o tipo legado sem oferecê-lo em novos cadastros", async ({
    page,
  }) => {
    await page.goto(`/membros/${fixture.members[30]}/editar`);
    for (let i = 0; i < 3; i++)
      await page.getByRole("button", { name: "Próximo", exact: true }).click();
    const type = page.getByRole("combobox", {
      name: "Tipo de cadastro *",
      exact: true,
    });
    await expect(type).toHaveValue("CONGREGATED");
    expect(await type.locator("option").allTextContents()).toContain(
      "Congregado",
    );
  });
});

test("lista mobile abre a ficha e aplica ou descarta filtros no painel inferior", async ({ page }, info) => {
  test.skip(!fixture || !process.env.E2E_STORAGE_STATE, "Requer membros fictícios locais.");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/membros");
  await expect(page.getByRole("link", { name: "Novo membro" })).toBeVisible();
  const summary = page.getByRole("region", { name: "Resumo dos membros" });
  await expect(summary.locator("article:visible")).toHaveCount(3);
  const card = page.getByRole("button", { name: /^Ver ficha de / });
  await expect(card.nth(1)).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: info.outputPath("membros-mobile.png"), animations: "disabled" });
  await expect(card.first().locator("strong")).toHaveCSS("font-size", "12px");
  await card.nth(12).evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const listPosition = await page.evaluate(() => scrollY);
  await card.nth(12).click();
  const details = page.getByRole("dialog", { name: "Ficha do membro", exact: true });
  await expect(details).toHaveCSS("border-top-left-radius", "0px");
  await expect.poll(() => details.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return [Math.round(rect.left), Math.round(rect.width), Math.round(rect.bottom)];
  })).toEqual([0, 390, 844]);
  await expect(details.getByRole("link", { name: "Editar cadastro" })).toBeVisible();
  await details.getByRole("button", { name: "Fechar modal" }).click();
  await expect(card.nth(12)).toBeFocused();
  expect(Math.abs(await page.evaluate(() => scrollY) - listPosition)).toBeLessThanOrEqual(1);
  const open = page.getByRole("button", { name: "Abrir filtros de membros" });
  await expect(open).toHaveAttribute("data-active", "false");
  await open.click();
  const sheet = page.getByRole("dialog", { name: "Filtros de membros" });
  const region = sheet.getByRole("combobox", { name: "Regional", exact: true });
  await region.click();
  await page.getByRole("listbox", { name: "Regional" }).getByRole("option", { name: "Regional de Teste A" }).click();
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await expect(page).not.toHaveURL(/region=/);
  await open.click();
  await expect(region).toHaveValue("");
  await region.click();
  await page.getByRole("listbox", { name: "Regional" }).getByRole("option", { name: "Regional de Teste A" }).click();
  await sheet.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(page).toHaveURL(/region=/);
  await expect(open).toHaveAttribute("data-active", "true");
  await page.getByRole("button", { name: /Remover filtro Regional de Teste A/ }).click();
  await expect(page).not.toHaveURL(/region=/);
  await expect(open).toHaveAttribute("data-active", "false");
  await expect(page.getByRole("button", { name: "Remover filtro Ativo" })).toHaveCount(0);
});

test("busca mobile mantém a dica e o indicador de carregamento dentro do campo", async ({ page }) => {
  test.skip(!fixture || !process.env.E2E_STORAGE_STATE, "Requer membros fictícios locais.");
  await page.setViewportSize({ width: 320, height: 380 });
  await page.goto("/membros");
  const search = page.getByRole("textbox", { name: "Pesquisar membros" });
  await search.fill("A");
  const hint = page.getByText("Mínimo de 2 caracteres");
  await expect(hint).toBeVisible();
  const field = (await search.boundingBox())!;
  const message = (await hint.boundingBox())!;
  expect(message.x).toBeGreaterThan(field.x);
  expect(message.y).toBeGreaterThanOrEqual(field.y);
  expect(message.x + message.width).toBeLessThanOrEqual(field.x + field.width);
  expect(message.y + message.height).toBeLessThanOrEqual(field.y + field.height);

  let resume!: () => void;
  const hold = new Promise<void>(resolve => { resume = resolve; });
  await page.route("**/membros*", async route => {
    if (route.request().method() === "POST") await hold;
    await route.continue();
  });
  try {
    await search.fill("Ana de Teste");
    await search.press("Enter");
    const status = page.getByRole("status").filter({ hasText: "Buscando..." });
    await expect(status.locator("svg")).toBeVisible();
    await expect(status.locator("span")).toHaveCSS("clip-path", "inset(50%)");
    const skeleton = page.getByRole("status", { name: "Carregando membros" });
    await expect(skeleton).toBeVisible();
    const loadingRows = (await skeleton.boundingBox())!;
    const searchBox = (await search.boundingBox())!;
    expect(loadingRows.y - (searchBox.y + searchBox.height)).toBeCloseTo(16, 0);
    await expect(search).toBeFocused();
  } finally { resume(); }
  const memberCard = page.getByRole("article").filter({ has: page.getByRole("button", { name: "Ver ficha de Ana de Teste" }) });
  await expect(memberCard).toBeVisible();
  const loadedRow = (await memberCard.boundingBox())!;
  const searchBox = (await search.boundingBox())!;
  expect(loadedRow.y - (searchBox.y + searchBox.height)).toBeCloseTo(16, 0);
  await expect(search).toBeFocused();
});

test("paginação e cadastro de membros funcionam em uma tela estreita", async ({ page }) => {
  test.skip(!fixture || !process.env.E2E_STORAGE_STATE, "Requer os membros fictícios locais.");
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/membros");
  const nextPage = page.getByRole("button", { name: "Próxima", exact: true });
  await nextPage.click();
  await expect(page).toHaveURL(/page=2/);
  const filters = page.getByRole("button", { name: "Abrir filtros de membros" });
  await filters.click();
  const sheet = page.getByRole("dialog", { name: "Filtros de membros" });
  await sheet.getByRole("combobox", { name: "Registros por página" }).selectOption("50");
  await sheet.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(page).toHaveURL(/pageSize=50/);
  await expect(filters).toHaveAttribute("data-active", "false");
  await expect(nextPage).toBeDisabled();
  await expect(page.getByRole("main").getByText("Página 1 de 1", { exact: true })).toBeVisible();
  const add = page.getByRole("link", { name: "Novo membro" });
  await expect(add).toHaveCSS("position", "fixed");
  await add.click();
  await expect(page).toHaveURL(/\/membros\/novo$/);
  await expect(page.getByRole("heading", { name: "Cadastrar Membro" })).toBeHidden();
  const steps = page.getByRole("list", { name: "Etapas do formulário de membros" });
  await expect(steps.getByRole("button")).toHaveCount(6);
  await expect(steps.getByRole("button").first()).toHaveAttribute("aria-current", "step");
  const back = page.getByRole("link", { name: "Voltar para membros" });
  await expect(back).toHaveAttribute("href", "/membros");
  const row = (await steps.boundingBox())!;
  const arrow = (await back.boundingBox())!;
  expect(arrow.x + arrow.width).toBeLessThanOrEqual(row.x + 1);
  expect(arrow.y + arrow.height / 2).toBeCloseTo(row.y + row.height / 2, 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const jump = page.getByRole("button", { name: "Ir para o fim da etapa" });
  await expect(jump).toBeInViewport({ ratio: 1 });
  await jump.click();
  await expect(jump).toBeHidden();
  const next = page.getByRole("button", { name: "Próximo", exact: true });
  await expect(next).toBeFocused();
  const nav = await page.getByRole("navigation", { name: "Navegação inferior" }).boundingBox();
  const action = await next.boundingBox();
  expect(action!.y + action!.height).toBeLessThanOrEqual(nav!.y);
  const name = page.getByRole("textbox", { name: "Nome completo *", exact: true });
  await expect(name).toHaveCSS("background-color", "rgb(248, 249, 252)");
  await name.fill("Ana de Teste");
  await expect(name).toHaveCSS("background-color", "rgb(255, 255, 255)");
  const field = page.getByRole("textbox", { name: "Profissão", exact: true });
  await field.focus();
  // Em alguns celulares o teclado reduz somente a área visível da página.
  await page.evaluate(() => {
    const viewport = window.visualViewport!;
    Object.defineProperty(viewport, "height", { configurable: true, value: 330 });
    viewport.dispatchEvent(new Event("resize"));
  });
  try {
    await expect.poll(() => field.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThan(330);
    await expect(field).toBeFocused();
  } finally {
    await page.evaluate(() => {
      const viewport = window.visualViewport!;
      Reflect.deleteProperty(viewport, "height");
      viewport.dispatchEvent(new Event("resize"));
    });
  }
  await page.setViewportSize({ width: 320, height: 330 });
  await expect.poll(async () => {
    const box = (await field.boundingBox())!;
    const header = (await page.getByRole("banner").boundingBox())!;
    const nav = (await page.getByRole("navigation", { name: "Navegação inferior" }).boundingBox())!;
    return box.y >= header.y + header.height && box.y + box.height <= nav.y;
  }).toBe(true);
  await expect(field).toBeFocused();
  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByRole("button", { name: "Próximo", exact: true }).click();
  await expect(steps.getByRole("button").nth(1)).toHaveAttribute("aria-current", "step");
  await page.getByRole("button", { name: "Voltar", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Nome completo *", exact: true })).toHaveValue("Ana de Teste");
  await steps.getByRole("button").nth(3).click();
  const church = page.getByText("Igreja atual:", { exact: false }).filter({ has: page.locator("strong") }).last();
  await expect(church).toHaveCSS("display", "grid");
  const labelAndName = await church.evaluate(el => {
    const label = document.createRange();
    label.selectNodeContents(el.firstChild!);
    return [label.getBoundingClientRect().bottom, el.querySelector("strong")!.getBoundingClientRect().top];
  });
  expect(labelAndName[1]).toBeGreaterThanOrEqual(labelAndName[0]);
});

for (const width of [320, 390]) {
  test(`skeletons e ações da ficha acompanham as abas a ${width}px`, async ({ page }) => {
    test.skip(!fixture?.memberVisualEvent || !process.env.E2E_STORAGE_STATE, "Requer os dados fictícios de member-visual-local.");
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/membros");
    let gate = Promise.withResolvers<void>();
    await page.route("**/membros*", async route => {
      if (route.request().headers()["next-action"]) await gate.promise;
      await route.continue();
    });
    const dialog = page.getByRole("dialog", { name: "Ficha do membro" });
    const menu = dialog.getByRole("button", { name: "Seções da ficha" });
    try {
      await page.getByRole("button", { name: "Ver ficha de Ana de Teste", exact: true }).click();
      const initial = dialog.getByRole("status", { name: "Carregando ficha do membro" });
      await expect(initial.locator("dl").first().locator("dt")).toHaveCount(14);
      const fields = await initial.locator("dl").first().boundingBox();
      gate.resolve();
      await expect(initial).toBeHidden();
      const loadedFields = await dialog.locator("dl").first().boundingBox();
      expect(Math.abs(fields!.y - loadedFields!.y)).toBeLessThan(2);
      expect(Math.abs(fields!.height - loadedFields!.height)).toBeLessThan(2);
      await dialog.locator("details summary").click();
      const edit = dialog.getByRole("button", { name: "Editar Cargo", exact: true });
      await expect(edit).toHaveText("");
      await edit.click();
      const editor = page.getByRole("dialog", { name: "Editar Cargo", exact: true });
      await editor.getByRole("button", { name: "Fechar modal" }).click();

      for (const [tab, label, list] of [
        ["Histórico eclesiástico", "Carregando histórico eclesiástico", "ol"],
        ["Eventos", "Carregando eventos do membro", "ul"],
        ["Financeiro", "Carregando financeiro", "ul"],
      ]) {
        gate = Promise.withResolvers<void>();
        await menu.click();
        await dialog.getByRole("button", { name: tab, exact: true }).click();
        const pending = dialog.getByRole("status", { name: label });
        await expect(pending.locator(list + " > li")).toHaveCount(3);
        const firstRow = await pending.locator(list + " > li").first().boundingBox();
        gate.resolve();
        await expect(pending).toBeHidden();
        const loaded = await dialog.locator("[data-modal-body] " + list + " > li:visible").first().boundingBox();
        expect(Math.abs(firstRow!.y - loaded!.y)).toBeLessThan(3);
        expect(firstRow!.width).toBe(loaded!.width);
      }

      const start = dialog.getByRole("textbox", { name: "Data inicial" });
      const end = dialog.getByRole("textbox", { name: "Data final" });
      const apply = dialog.getByRole("button", { name: "Aplicar filtros" });
      await expect(apply).toHaveText("");
      const boxes = await Promise.all([start.boundingBox(), end.boundingBox(), apply.boundingBox()]);
      expect(boxes.map(box => box!.y)).toEqual([boxes[0]!.y, boxes[0]!.y, boxes[0]!.y]);
      expect(boxes[2]!.height).toEqual(boxes[0]!.height);
      await start.fill("02/11/2026");
      await end.fill("02/11/2026");
      await apply.click();
      await expect(dialog.getByText("Nenhuma entrada encontrada para o período.")).toBeVisible();
    } finally { gate.resolve(); }
  });
}
