import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";

type Fixture = { otherBirthdayMonth?: number; regions: string[]; sessions: Record<string, string> };
const path = process.env.E2E_MEMBER_REPORT_FIXTURE;
const fixture: Fixture | null = path ? JSON.parse(readFileSync(path, "utf8")) : null;
const url = "/membros/aniversariantes";
test.skip(!process.env.E2E_STORAGE_STATE || !fixture?.otherBirthdayMonth, "Requer sessões locais e member-reports-local.mjs setup --birthdays.");

test("abre em Hoje, filtra por mês e matrícula e mantém o WhatsApp no celular", async ({ page }, info) => {
  await page.goto("/membros");
  await page.getByRole("link", { name: "Aniversariantes", exact: true }).click();
  const table = page.getByRole("table", { name: "Aniversariantes" });
  await expect(page.getByRole("link", { name: "Dia", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(table.getByRole("row")).toHaveCount(3);
  const headers = table.getByRole("columnheader");
  await expect(headers).toHaveText(["Membro", "Congregação", "Cargo", "Data de nascimento", "WhatsApp"]);
  await expect(headers.last()).toHaveCSS("text-align", "left");
  const contact = table.getByRole("row").nth(1).getByRole("cell").last();
  await expect(contact).toHaveCSS("text-align", "left");
  await expect(contact.getByRole("link")).toHaveAttribute("href", "https://wa.me/5511999998888");
  await expect(table).toContainText("Diaconisa");
  await expect(table).toContainText("00002");
  await expect(table.getByRole("link")).toHaveCount(1);
  await page.getByRole("link", { name: "Mês", exact: true }).click();
  await page.getByLabel("Mês do aniversário").selectOption(String(fixture!.otherBirthdayMonth));
  await expect(page.getByRole("main").getByText(/25 aniversariantes/)).toBeVisible();
  const periods = page.getByRole("navigation", { name: "Período dos aniversários" });
  await expect(periods.getByRole("link")).toHaveText(["Dia", "Semana", "Mês"]);
  await page.getByRole("link", { name: "Próxima" }).click();
  await expect(page.getByRole("main").getByText("Página 2 de 2")).toBeVisible();
  await periods.getByRole("link", { name: "Dia", exact: true }).click();
  await page.getByRole("textbox", { name: "Pesquisar aniversariantes" }).fill("00001");
  await expect(table.getByRole("row")).toHaveCount(2);
  const pdf = page.getByRole("button", { name: "Exportar PDF" });
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(async () => {
      const group = (await periods.boundingBox())!;
      const button = (await pdf.boundingBox())!;
      const last = (await periods.getByRole("link", { name: "Mês", exact: true }).boundingBox())!;
      expect(Math.abs((group.y + group.height / 2) - (button.y + button.height / 2))).toBeLessThan(3);
      expect(button.x).toBeGreaterThanOrEqual(group.x + group.width);
      expect(last.x + last.width).toBeLessThanOrEqual(group.x + group.width);
    }).toPass({ timeout: 3000 });
  }
  await expect(table).toBeHidden();
  await expect(page.getByRole("link", { name: /Abrir WhatsApp de Ana/ })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.getByRole("textbox", { name: "Pesquisar aniversariantes" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("aniversariantes-celular.png"), animations: "disabled" });
});

test("mantém os controles estáveis durante a troca de período e volta ao primeiro cartão ao paginar", async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(url);
  const main = page.getByRole("main");
  const week = main.getByRole("link", { name: "Semana", exact: true });
  const search = main.getByRole("textbox", { name: "Pesquisar aniversariantes" });
  await expect(main.getByText(/2 aniversariantes/)).toBeVisible();
  const top = (await search.boundingBox())!.y;
  const gate = Promise.withResolvers<void>();
  await page.route("**/membros/aniversariantes?**", async (route) => {
    if (new URL(route.request().url()).searchParams.get("period") === "week") await gate.promise;
    await route.continue();
  });
  await week.click();
  try {
    await expect(week).toHaveAttribute("aria-current", "page");
    await expect(main.getByText(/2 aniversariantes/)).toBeHidden();
    await expect(main.getByText("Atualizando aniversariantes…")).toBeVisible();
    await expect(main.getByRole("button", { name: "Exportar PDF" })).toBeDisabled();
    expect((await search.boundingBox())!.y).toBeCloseTo(top, 0);
  } finally { gate.resolve(); }
  await expect(main.getByText(/3 aniversariantes/)).toBeVisible();
  expect((await search.boundingBox())!.y).toBeCloseTo(top, 0);
  await main.getByRole("link", { name: "Mês", exact: true }).click();
  await main.getByLabel("Mês do aniversário").selectOption(String(fixture!.otherBirthdayMonth));
  await expect(main.getByText(/25 aniversariantes/)).toBeVisible();
  const next = main.getByRole("link", { name: "Próxima" });
  await next.scrollIntoViewIfNeeded();
  expect((await next.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: info.outputPath("paginacao-celular.png"), animations: "disabled" });
  for (const [direction, number] of [["Próxima", 2], ["Anterior", 1]] as const) {
    await main.getByRole("link", { name: direction }).click();
    await expect(main.getByText(`Página ${number} de 2`)).toBeVisible();
    await expect(main.getByRole("article").first()).toBeInViewport({ ratio: 0.9 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("consulta e exporta a semana inteira, com a aba ativa no cabeçalho", async ({ page }, info) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto(url);
  const week = page.getByRole("link", { name: "Semana", exact: true });
  const header = page.locator("header").filter({ has: week });
  await expect(header.getByRole("button", { name: "Exportar PDF" })).toBeVisible();
  const search = page.getByRole("textbox", { name: "Pesquisar aniversariantes" });
  const top = (await search.boundingBox())!.y;
  await week.click();
  await page.mouse.move(0, 0);
  await expect(week).toHaveAttribute("aria-current", "page");
  await expect(week).toHaveCSS("background-color", await page.getByRole("link", { name: "Aniversariantes", exact: true }).evaluate((tab) => getComputedStyle(tab).backgroundColor));
  const table = page.getByRole("table", { name: "Aniversariantes" });
  await expect(table.getByRole("row")).toHaveCount(4);
  expect((await search.boundingBox())!.y).toBeCloseTo(top, 0);
  await expect(table).toContainText("00007");
  const requested = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/api/members/reports"));
  const file = page.waitForEvent("download");
  await header.getByRole("button", { name: "Exportar PDF" }).click();
  expect((await requested).postDataJSON().filters.period).toBe("week");
  await (await file).saveAs(info.outputPath("aniversariantes-semana.pdf"));
});

for (const path of ["/membros", url]) {
  test(`exibe a aba de aniversariantes só no desktop em ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 844 });
    await page.goto(path);
    const tab = page.getByRole("main").getByRole("link", { name: "Aniversariantes", exact: true });
    await expect(tab).toBeVisible();
    for (const width of [1023, 851, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(tab).toBeHidden();
    }
    await page.setViewportSize({ width: 1024, height: 844 });
    await expect(tab).toBeVisible();
  });
}

for (const width of [1024, 1440]) {
  test(`o sino volta ao dia sem reter a pesquisa em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(url + "?period=all");
    const main = page.getByRole("main");
    const input = main.getByRole("textbox", { name: "Pesquisar aniversariantes" });
    await input.fill("00001");
    await expect(main.getByText(/1 aniversariante$/)).toBeVisible();
    const header = page.getByRole("banner");
    await header.getByLabel(/^Notificações/).click();
    await header.getByRole("link", { name: "Ver Lista de Aniversariantes" }).click();
    await expect(page).toHaveURL(/\/membros\/aniversariantes$/);
    await expect(input).toHaveValue("");
    await expect(main.getByText(/2 aniversariantes$/)).toBeVisible();
    await expect(main.getByRole("button", { name: "Exportar PDF" })).toBeEnabled();
    await page.goBack();
    await expect(input).toHaveValue("00001");
    await expect(main.getByText(/1 aniversariante$/)).toBeVisible();
  });
}

test("a busca mantém espaço para digitar e para limpar os filtros em 320px", async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto(url);
  const main = page.getByRole("main");
  const input = main.getByRole("textbox", { name: "Pesquisar aniversariantes" });
  const reset = main.getByRole("button", { name: "Limpar filtros de aniversariantes" });
  const gate = Promise.withResolvers<void>();
  await page.route("**/membros/aniversariantes?**", async route => {
    if (new URL(route.request().url()).searchParams.has("search")) await gate.promise;
    await route.continue();
  });
  try {
    for (const value of ["00", "00001"]) {
      await input.fill(value);
      const space = await input.evaluate(element => {
        const style = getComputedStyle(element);
        return element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      });
      expect(space).toBeGreaterThanOrEqual(value.length * 9);
      const box = (await input.boundingBox())!;
      expect(box.x + box.width).toBeLessThan((await reset.boundingBox())!.x);
    }
    await expect(main.getByRole("article")).toHaveCount(2);
    await expect(main.getByRole("button", { name: "Exportar PDF" })).toBeDisabled();
    await page.screenshot({ path: info.outputPath("busca-compacta.png"), animations: "disabled" });
  } finally { gate.resolve(); }
  await expect(main.getByRole("article")).toHaveCount(1);
});

test("o sino cancela a pesquisa ainda não enviada mesmo na página de hoje", async ({ page }) => {
  await page.clock.install();
  await page.goto(url);
  const input = page.getByRole("textbox", { name: "Pesquisar aniversariantes" });
  await expect(input).toBeVisible();
  const header = page.getByRole("banner");
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 1000)));
  await input.fill("00001");
  await header.getByLabel(/^Notificações/).click();
  await header.getByRole("link", { name: "Ver Lista de Aniversariantes" }).click();
  await page.clock.runFor(700);
  await page.clock.resume();
  await expect(input).toHaveValue("");
  await expect(page).toHaveURL(/\/membros\/aniversariantes$/);
  await expect(page.getByRole("main").getByText(/2 aniversariantes$/)).toBeVisible();
});

test("pesquisa a partir de três caracteres, sinaliza carregamento e mantém o foco", async ({ page }) => {
  await page.goto(url + "?period=all");
  const input = page.getByRole("textbox", { name: "Pesquisar aniversariantes" });
  const table = page.getByRole("table", { name: "Aniversariantes" });
  await expect(table).toBeVisible();
  await input.fill("00");
  await expect(page.getByText("Mínimo de 3 caracteres")).toBeVisible();
  await expect(page).not.toHaveURL(/search=/);
  await expect(table.getByRole("row")).toHaveCount(21);
  await expect(page.getByRole("button", { name: "Filtrar", exact: true })).toHaveCount(0);

  const gate = Promise.withResolvers<void>();
  await page.route("**/membros/aniversariantes?**", async (route) => {
    if (new URL(route.request().url()).searchParams.get("search") === "000") await gate.promise;
    await route.continue();
  });
  await input.press("0");
  try {
    await expect(page.getByText("Buscando...", { exact: true })).toBeVisible();
    await expect(table.getByRole("row")).toHaveCount(21);
    await expect(page.getByRole("status", { name: "Carregando aniversariantes" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Próxima" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Exportar PDF" })).toBeDisabled();
  } finally { gate.resolve(); }
  await expect(page).toHaveURL(/search=000(?:&|$)/);
  await expect(table).toBeVisible();
  await expect(input).toBeFocused();
  await input.pressSequentially("07");
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(table).toContainText("00007");
  await input.fill("00");
  await expect(table.getByRole("row")).toHaveCount(21);
  await page.getByRole("button", { name: "Limpar pesquisa", exact: true }).click();
  await expect(input).toHaveValue("");
});

test("exporta o PDF de todas as páginas e mantém os filtros", async ({ page }, info) => {
  await page.goto(url + "?period=all&page=2");
  await expect(page.getByRole("main").getByText("Página 2 de 2")).toBeVisible();
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar PDF" }).click();
  const file = await downloadEvent;
  expect(file.suggestedFilename()).toBe("aniversariantes.pdf");
  const pdf = await PDFDocument.load(readFileSync((await file.path())!));
  expect(pdf.getPageCount()).toBeGreaterThan(1);
  await file.saveAs(info.outputPath("aniversariantes.pdf"));
  await page.getByRole("combobox", { name: "Regional", exact: true }).selectOption(fixture!.regions[1]);
  await expect(page.getByRole("main").getByText(/3 aniversariantes/)).toBeVisible();
  const filteredEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar PDF" }).click();
  const filtered = await filteredEvent;
  expect((await PDFDocument.load(readFileSync((await filtered.path())!))).getPageCount()).toBe(1);
  await filtered.saveAs(info.outputPath("aniversariantes-filtrados.pdf"));
  await page.screenshot({ path: info.outputPath("aniversariantes-desktop.png") });
});

for (const [scope, count] of [["congregation", 22]] as const) {
  test(`aplica escopo ${scope} à lista e às opções de filtro`, async ({ browser }) => {
    const page = await browser.newPage({ storageState: fixture!.sessions[scope] });
    try {
      await page.goto(url + "?period=all");
      await expect(page.getByRole("main").getByText(new RegExp(`· ${count} aniversariantes$`))).toBeVisible();
      await expect(page.getByRole("combobox", { name: "Congregação", exact: true })).toBeEnabled();
      await expect(page.getByRole("option", { name: "Regional de Teste A" })).toHaveCount(1);
      await expect(page.getByRole("option", { name: "Regional de Teste B" })).toHaveCount(0);
      await page.goto(url + "?period=all&regionId=" + fixture!.regions[1]);
      await expect(page.getByRole("heading", { name: "Nenhum aniversariante encontrado" })).toBeVisible();
    } finally { await page.close(); }
  });
}

test("mostra nascimento à esquerda na última coluna quando o WhatsApp é restrito", async ({ browser }) => {
  const page = await browser.newPage({ storageState: fixture!.sessions.viewer });
  try {
    await page.goto(url);
    const table = page.getByRole("table", { name: "Aniversariantes" });
    await expect(table.getByRole("columnheader", { name: "WhatsApp" })).toHaveCount(0);
    const lastHeader = table.getByRole("columnheader").last();
    await expect(lastHeader).toHaveText("Data de nascimento");
    await expect(lastHeader).toHaveCSS("text-align", "left");
    const lastCell = table.getByRole("row").nth(1).getByRole("cell").last();
    await expect(lastCell.locator("time")).toBeVisible();
    await expect(lastCell).toHaveCSS("text-align", "left");
  } finally { await page.close(); }
});

test("restringe o PDF sem permissão de exportação", async ({ playwright }) => {
  const api = await playwright.request.newContext({ baseURL: process.env.E2E_BASE_URL, storageState: fixture!.sessions.viewer });
  try {
    expect((await api.post("/api/members/reports", { data: { kind: "birthdays", format: "pdf", filters: {} } })).status()).toBe(403);
  } finally { await api.dispose(); }
});


test("oferece a consulta mensal quando não há aniversariante hoje na congregação", async ({ page }) => {
  await page.goto(url + "?regionId=" + fixture!.regions[1]);
  await expect(page.getByRole("heading", { name: "Nenhum aniversariante hoje" })).toBeVisible();
  await page.getByRole("link", { name: "Ver aniversariantes do mês" }).click();
  await expect(page.getByRole("combobox", { name: "Mês do aniversário" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Regional", exact: true })).toHaveValue(fixture!.regions[1]);
});
