import { expect, test } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import { readFileSync } from "node:fs";
import { extractText } from "unpdf";
import ExcelJS from "exceljs";
import { dirname, join } from "node:path";

const fixture = process.env.E2E_FINANCE_FIXTURE;
const session = process.env.E2E_STORAGE_STATE;
const api = process.env.NEXT_PUBLIC_SUPABASE_URL;
test.skip(!fixture || !session || process.env.E2E_ASSETS_LOCAL !== "true",
  "Requer as sessões de finance-local e uma igreja de teste descartável com E2E_ASSETS_LOCAL=true.");
test.describe.configure({ mode: "default" });

test.beforeAll(async () => {
  for (const url of [api, process.env.E2E_BASE_URL]) {
    if (!url || new URL(url).hostname !== "127.0.0.1") throw new Error("Somente em ambiente local.");
  }
  const { churchId } = JSON.parse(readFileSync(fixture!, "utf8"));
  const { cookies } = JSON.parse(readFileSync(session!, "utf8"));
  const client = createServerClient(api!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: { getAll: () => cookies, setAll: () => {} },
  });
  const { data, error } = await client.rpc("get_church_asset_page", { p_church_id: churchId });
  expect(error).toBeNull();
  if (data.total === 21) return;
  expect(data.total).toBe(0);
  const items = [
    { name: "Cadeiras", category: "FURNITURE", location: "Salão", quantity: 30, unit_value: 120 },
    { name: "Câmera de transmissão", category: "MEDIA", location: "Estúdio", unit_value: 4800.50, is_estimated: true },
    { name: "Furadeira", category: "TOOLS", location: "Depósito", quantity: 2, unit_value: 250 },
    { name: "Amplificador", category: "SOUND", location: "Templo" },
    { name: "Tripé de câmera", category: "MEDIA", location: "Estúdio" },
    { name: "Casa pastoral", category: "REAL_ESTATE", location: "Rua das Flores, 120", unit_value: 520000 },
    { name: "Computador", category: "ELECTRONICS", location: "Secretaria", unit_value: 3990 },
    { name: "Lote para expansão", category: "LAND", location: "Quadra 14, lote 2", unit_value: 680000 },
    { name: "Mesa de som", category: "SOUND", location: "Templo", unit_value: 14500 },
    { name: "Armário de arquivos", category: "FURNITURE", location: "Secretaria", unit_value: 1690 },
    ...Array.from({ length: 11 }, (_, index) => ({
      name: `Microfone ${String(index + 1).padStart(2, "0")}`, category: "SOUND", location: "Templo",
    })),
  ];
  const result = await client.from("church_assets").insert(items.map(item => ({
    church_id: churchId, quantity: 1, unit_value: 100, is_estimated: false, ...item,
  })));
  expect(result.error).toBeNull();
});

const globalTotals = ["21", "51", "R$ 1.230.380,50"];

test("aplica o nome só por Enter ou pela lupa e preserva os indicadores da Catedral", async ({ page }) => {
  await page.goto("/estrutura-eclesiastica/regionais");
  let requests = 0;
  page.on("request", request => {
    if (request.method() === "POST" && new URL(request.url()).pathname === "/patrimonio") requests++;
  });
  await page.getByRole("link", { name: "Patrimônio", exact: true }).click();
  const rows = page.getByRole("table", { name: "Bens da Catedral" }).locator("tbody tr");
  const totals = page.getByLabel("Resumo do patrimônio");
  const search = page.getByRole("searchbox", { name: "Buscar por nome" });
  const category = page.getByLabel("Filtrar por categoria").filter({ visible: true });
  await expect(rows).toHaveCount(20);
  await expect(totals.locator("strong")).toHaveText(globalTotals);
  await expect(totals).toContainText("Inclui estimativas");
  await expect(rows.first()).toContainText("Amplificador");
  const chairs = rows.filter({ hasText: "Cadeiras" });
  await expect(chairs).toContainText("PAT-000001");
  await expect(chairs).toContainText("R$ 3.600,00");
  expect(requests).toBe(0);
  await page.getByRole("button", { name: "Próxima página" }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Tripé de câmera");
  await expect(totals.locator("strong")).toHaveText(globalTotals);

  await search.pressSequentially("CAMERA");
  await page.waitForTimeout(400); // Aguarda além do antigo intervalo de busca automática.
  expect(requests).toBe(1);
  await expect(rows).toHaveCount(1);
  await search.press("Enter");
  await expect(rows).toHaveCount(2);
  expect(requests).toBe(2);
  await expect(totals.locator("strong")).toHaveText(globalTotals);
  await search.fill("Furadeira");
  await category.selectOption("TOOLS");
  await expect(page.getByText("Nenhum resultado encontrado")).toBeVisible();
  await expect(totals.locator("strong")).toHaveText(globalTotals);
  await page.getByRole("button", { name: "Pesquisar por nome" }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Furadeira");
  await expect(page.getByText("1 registro · Página 1 de 1", { exact: true }).filter({ visible: true })).toBeVisible();
  expect(requests).toBe(4);
  await expect(totals.locator("strong")).toHaveText(globalTotals);
  await expect(totals).toContainText("Inclui estimativas");
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page.getByText(/Página 1 de 2/).filter({ visible: true })).toBeVisible();
  await expect(category).toHaveValue("");
});

test("apagar a busca restaura a primeira página e o X preserva a categoria", async ({ page }) => {
  await page.goto("/patrimonio");
  const search = page.getByRole("searchbox", { name: "Buscar por nome" });
  const rows = page.getByRole("table").locator("tbody tr");
  const clear = page.getByRole("button", { name: "Limpar pesquisa" });
  const category = page.getByLabel("Filtrar por categoria").filter({ visible: true });
  await expect(rows).toHaveCount(20);
  let requests = 0;
  page.on("request", req => { if (req.method() === "POST" && new URL(req.url()).pathname === "/patrimonio") requests++; });
  await page.setViewportSize({ width: 1024, height: 850 });
  await search.fill("rascunho");
  await expect.poll(() => clear.evaluate(element => {
    const field = element.closest('[role="search"]')!.getBoundingClientRect();
    return Math.abs(field.right - element.getBoundingClientRect().right);
  })).toBeLessThan(2);
  await clear.click();
  await expect(search).toBeFocused();
  expect(requests).toBe(0);
  await search.fill("tripé");
  await search.press("Enter");
  await expect(rows).toHaveCount(1);
  await search.selectText();
  await search.press("Backspace");
  await expect(rows).toHaveCount(20);
  await expect(page.getByText(/Página 1 de 2/).filter({ visible: true })).toBeVisible();
  await category.selectOption("MEDIA");
  await expect(rows).toHaveCount(2);
  await search.fill("tripé");
  await search.press("Enter");
  await expect(rows).toHaveCount(1);
  await clear.click();
  await expect(rows).toHaveCount(2);
  await expect(search).toBeFocused();
  await expect(category).toHaveValue("MEDIA");
  await expect(page.getByLabel("Resumo do patrimônio").locator("strong")).toHaveText(globalTotals);
  expect(requests).toBe(5);
});

test("gera PDF e Excel da categoria inteira e preserva a pesquisa da tela", async ({ page }) => {
  await page.goto("/patrimonio");
  const filter = page.getByLabel("Filtrar por categoria").filter({ visible: true });
  const search = page.getByRole("searchbox");
  await filter.selectOption("MEDIA");
  await search.fill("transmissão");
  await search.press("Enter");
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "Relatório", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const category = dialog.getByLabel("Categoria do relatório");
  await expect(category).toHaveValue("MEDIA");
  const download = async (label: string) => {
    const [file, response] = await Promise.all([
      page.waitForEvent("download"), page.waitForResponse(res => res.url().endsWith("/api/assets/report")),
      dialog.getByRole("button", { name: label }).click(),
    ]);
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-store");
    return file;
  };
  const pdf = await download("Baixar PDF");
  expect(pdf.suggestedFilename()).toBe("patrimonio-midia.pdf");
  const { text } = await extractText(new Uint8Array(readFileSync(await pdf.path())), { mergePages: true });
  for (const value of ["Câmera de transmissão", "Tripé de câmera", "4.900,50", "Inclui estimativas"]) expect(text).toContain(value);
  expect(text).not.toContain("Casa pastoral");
  await category.selectOption("VEHICLE");
  await dialog.getByRole("button", { name: "Baixar PDF" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Nenhum bem cadastrado nesta categoria.");
  await category.selectOption("REAL_ESTATE");
  await dialog.getByLabel("Formato").selectOption("xlsx");
  const excel = await download("Baixar Excel");
  expect(excel.suggestedFilename()).toBe("patrimonio-imoveis.xlsx");
  const book = new ExcelJS.Workbook();
  await book.xlsx.readFile(await excel.path());
  const sheet = book.worksheets[0];
  expect(sheet.rowCount).toBe(7);
  expect(sheet.getCell("B7").value).toBe("Casa pastoral");
  expect(sheet.getCell("E7").value).toBe(520000);
  await dialog.getByRole("button", { name: "Fechar modal" }).click();
  await expect(filter).toHaveValue("MEDIA");
  await expect(search).toHaveValue("transmissão");
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(1);
});

test("separa a coluna de ações dos valores da tabela", async ({ page }) => {
  await page.goto("/patrimonio");
  const row = page.getByRole("row").filter({ hasText: "Casa pastoral" });
  for (const width of [1440, 1024, 840]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(row).toBeVisible();
    await expect(row.getByText("R$ 520.000,00")).toBeVisible();
    await expect.poll(() => row.evaluate(element => {
      const amount = element.querySelector("td:nth-child(5) strong")!;
      const actions = element.querySelector("[data-row-actions] button")!;
      return actions.getBoundingClientRect().left - amount.getBoundingClientRect().right;
    })).toBeGreaterThanOrEqual(42);
    await expect.poll(() => row.getByText("R$ 520.000,00").evaluate(element => element.getClientRects().length)).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("mantém o valor de sete dígitos em uma linha nos tablets", async ({ page }) => {
  await page.goto("/patrimonio");
  const amount = page.getByRole("region", { name: "Resumo do patrimônio" }).getByText("R$ 1.230.380,50");
  await expect(amount).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1024, 768]) {
    await page.setViewportSize({ width, height: 860 });
    await expect.poll(() => amount.evaluate(element =>
      element.clientHeight <= Math.ceil(parseFloat(getComputedStyle(element).lineHeight)),
    )).toBe(true);
  }
});

test("ignora a resposta anterior se o nome mudar enquanto a consulta estiver pendente", async ({ page }) => {
  await page.goto("/patrimonio");
  const search = page.getByRole("searchbox", { name: "Buscar por nome" });
  const gate = Promise.withResolvers<void>();
  const pending = Promise.withResolvers<void>();
  await page.route("**/patrimonio", async route => {
    pending.resolve();
    await gate.promise;
    await route.continue();
  }, { times: 1 });
  try {
    await search.fill("Microfone");
    await search.press("Enter");
    await pending.promise;
    await search.fill("Cadeiras");
    await search.press("Enter");
    await expect(page.getByLabel("Resumo do patrimônio").locator("strong")).toHaveText(globalTotals);
    await expect(search).toBeFocused();
    await expect(page.getByLabel("Atualizando patrimônio")).toBeVisible();
  } finally {
    gate.resolve();
  }
  await expect(page.getByLabel("Resumo do patrimônio").locator("strong")).toHaveText(globalTotals);
  await expect(page.getByRole("table")).toContainText("Cadeiras");
  await expect(page.getByRole("table")).not.toContainText("Microfone");
});

test("limpar uma busca em andamento impede que a resposta antiga substitua a lista", async ({ page }) => {
  await page.goto("/patrimonio");
  const search = page.getByRole("searchbox");
  const gate = Promise.withResolvers<void>();
  const started = Promise.withResolvers<void>();
  await page.route("**/patrimonio", async route => {
    started.resolve();
    await gate.promise;
    await route.continue();
  }, { times: 1 });
  try {
    await search.fill("Cadeiras");
    await search.press("Enter");
    await started.promise;
    await search.clear();
    await expect(search).toHaveValue("");
  } finally {
    gate.resolve();
  }
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(20);
  await expect(page.getByText(/Página 1 de 2/).filter({ visible: true })).toBeVisible();
});

test("permite repetir a busca após uma falha de rede sem perder o filtro", async ({ page }) => {
  await page.goto("/patrimonio");
  await expect(page.getByRole("table")).toBeVisible();
  await page.route("**/patrimonio", route => route.abort(), { times: 1 });
  const search = page.getByRole("searchbox", { name: "Buscar por nome" });
  await search.fill("Furadeira");
  await search.press("Enter");
  await expect(page.getByText("Não foi possível carregar o patrimônio.")).toBeVisible();
  await expect(page.getByLabel("Resumo do patrimônio").locator("strong")).toHaveText(globalTotals);
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(page.getByRole("table")).toContainText("Furadeira");
  await expect(page.getByLabel("Resumo do patrimônio").locator("strong")).toHaveText(globalTotals);
});

test("no celular, o menu do perfil não oferece Patrimônio", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/perfil");
  await page.getByLabel("Menu do perfil", { exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("link", { name: "Meu perfil", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Patrimônio", exact: true })).toHaveCount(0);
});

test("no celular, o administrador ainda pode consultar os cartões pelo endereço direto", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/patrimonio");
  await expect(page.getByRole("heading", { name: "Bens da Catedral" })).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await page.getByLabel("Filtrar por categoria").filter({ visible: true }).click();
  await page.getByRole("listbox").getByRole("option", { name: "Mídia" }).click();
  const card = page.getByRole("article").filter({ hasText: "Câmera de transmissão" });
  await expect(card).toContainText("R$ 4.800,50");
  await expect(card).toContainText("Estimado");
  await page.getByRole("button", { name: "Relatório", exact: true }).click();
  const modal = page.getByRole("dialog");
  await expect(modal.getByRole("button", { name: "Baixar PDF" })).toBeEnabled();
  expect(await modal.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await modal.getByRole("button", { name: "Fechar modal" }).click();
  await expect(page.getByLabel("Resumo do patrimônio").locator("strong")).toHaveText(globalTotals);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("a secretaria não vê o menu e não entra pela URL", async ({ browser }) => {
  const page = await browser.newPage({ storageState: join(dirname(fixture!), "finance-secretary-session.json") });
  try {
    await page.goto("/perfil");
    await expect(page.getByRole("button", { name: "Salvar perfil" })).toBeVisible();
    await expect(page.locator('a[href="/patrimonio"]')).toHaveCount(0);
    await page.goto("/patrimonio");
    await expect(page).toHaveURL(/\/acesso-negado$/);
  } finally {
    await page.close();
  }
});
