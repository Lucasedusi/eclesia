import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { extractText } from "unpdf";
import { randomUUID } from "node:crypto";

test.skip(!process.env.E2E_STORAGE_STATE || process.env.E2E_ASSETS_WRITE_LOCAL !== "true" ||
  ![process.env.E2E_BASE_URL, process.env.NEXT_PUBLIC_SUPABASE_URL].every(url => url && new URL(url).hostname === "127.0.0.1"),
  "Requer igreja local descartável de gravação e E2E_ASSETS_WRITE_LOCAL=true.");
test.describe.configure({ mode: "default" });

const dialog = (page: Page) => page.getByRole("dialog");
const control = (page: Page, name: string) => dialog(page).getByLabel(name, { exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const choose = (page: Page, category: string) => control(page, "Categoria").selectOption(category);

async function create(page: Page, name: string, category: string, amount = "120,00") {
  await page.goto("/patrimonio");
  await button(page, "Novo cadastro").click();
  await choose(page, category);
  await control(page, "Nome do bem").fill(name);
  await control(page, "Valor do bem").fill(amount);
}

async function save(page: Page) {
  const response = page.waitForResponse(res => res.url().endsWith("/api/assets"));
  await button(page, "Salvar bem").click();
  expect((await response).status()).toBe(200);
  await expect(dialog(page)).toHaveCount(0);
}

async function search(page: Page, name: string) {
  const searchbox = page.getByRole("searchbox", { name: "Buscar por nome" });
  await searchbox.fill(name);
  await searchbox.press("Enter");
  await expect(page.getByRole("table").locator("tbody tr")).toHaveCount(1);
  await expect(page.getByRole("table")).toContainText(name);
}

test("as nove categorias mantêm os pares de campos e validam antes de salvar", async ({ page }) => {
  await page.goto("/patrimonio");
  await button(page, "Novo cadastro").click();
  await dialog(page).getByText("Informações complementares").click();
  for (const category of ["REAL_ESTATE", "VEHICLE", "LAND", "SOUND", "MEDIA", "ELECTRONICS", "TOOLS", "FURNITURE", "OTHER"]) {
    await choose(page, category);
    await expect(control(page, "Categoria")).toHaveValue(category);
    const fields = await dialog(page).locator('input:visible:not([type="checkbox"]), select:visible, textarea:visible')
      .or(dialog(page).getByRole("group", { name: "Tipo de valor" }))
      .evaluateAll(elements => elements.map(element => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return [x, y, width, height].map(Math.round);
      }));
    expect(fields.length % 2, category).toBe(0);
    expect(fields.length).toBeGreaterThanOrEqual(6);
    for (let i = 0; i < fields.length; i += 2) {
      if (i >= 2) expect(fields[i][1] - fields[i - 2][1] - fields[i - 2][3], category).toBeGreaterThanOrEqual(40);
      expect(fields[i][0]).toBeLessThan(fields[i + 1][0]);
      expect(fields[i].slice(1), category).toEqual(fields[i + 1].slice(1));
    }
  }
  await choose(page, "VEHICLE");
  await control(page, "Nome do bem").fill("Automóvel");
  const price = control(page, "Valor do bem");
  await price.pressSequentially("1");
  await expect(price).toHaveValue("0,01");
  await price.pressSequentially("23456");
  await expect(price).toHaveValue("1.234,56");
  await price.press("Backspace");
  await expect(price).toHaveValue("123,45");
  await price.pressSequentially("678901234");
  await expect(price).toHaveValue("123.456.789.012,34");
  await price.fill("0");
  await button(page, "Salvar bem").click();
  await expect(control(page, "Valor do bem")).toHaveAttribute("aria-invalid", "true");
  await control(page, "Valor do bem").fill("10.000,00");
  await button(page, "Salvar bem").click();
  await expect(control(page, "Placa")).toHaveAttribute("aria-invalid", "true");
  await expect(control(page, "RENAVAM")).toHaveAttribute("aria-invalid", "true");
});

test("salva um grupo, consulta a linha e edita sem refazer a leitura, mantendo os filtros", async ({ page }) => {
  const name = "Cadeira " + randomUUID().slice(0, 8);
  await create(page, name, "FURNITURE");
  await control(page, "Quantidade").fill("30");
  await control(page, "Valor estimado").check();
  await expect(dialog(page)).toContainText("R$ 3.600,00");
  await save(page);
  const totals = page.getByLabel("Resumo do patrimônio").locator("strong");
  const [records, units] = await totals.allTextContents();
  await search(page, name);
  await page.getByLabel("Filtrar por categoria").selectOption("FURNITURE");
  const row = page.getByRole("table").locator("tbody tr");
  await expect(row).toContainText("R$ 3.600,00");
  let calls = 0;
  page.on("request", req => { if (req.method() === "POST" && new URL(req.url()).pathname === "/patrimonio") calls++; });
  await row.getByText(name).click();
  await expect(dialog(page)).toContainText("Valor total · Estimado");
  await expect(page.getByText("Bem cadastrado", { exact: true })).toHaveCount(0);
  await button(page, "Editar bem").click();
  await expect(control(page, "Quantidade")).toHaveValue("30");
  await expect(control(page, "Valor unitário")).toHaveValue("120,00");
  expect(calls).toBe(1);
  await choose(page, "MEDIA");
  await expect(dialog(page).getByRole("alert")).toContainText("Quantidade");
  await button(page, "Manter categoria").click();
  await expect(control(page, "Quantidade")).toHaveValue("30");
  await choose(page, "MEDIA");
  await button(page, "Confirmar troca").click();
  await control(page, "Número de série").fill("001");
  await save(page);
  await expect(page.getByText("O bem salvo está fora dos filtros atuais.")).toBeVisible();
  await expect(page.getByText("Nenhum resultado encontrado")).toBeVisible();
  await expect(totals.first()).toHaveText(records);
  await expect(totals.nth(1)).toHaveText((Number(units.replaceAll(".", "")) - 29).toLocaleString("pt-BR"));
  await expect(page.getByRole("searchbox", { name: "Buscar por nome" })).toBeFocused();
  await expect(page.getByRole("searchbox", { name: "Buscar por nome" })).toHaveValue(name);
  await page.getByLabel("Filtrar por categoria").selectOption("MEDIA");
  await expect(row).toContainText("R$ 120,00");
});

test("preserva medidas e contas com zeros, protege contra edição concorrente e permite recarregar", async ({ page, context }) => {
  const name = "Casa " + randomUUID().slice(0, 8);
  await create(page, name, "REAL_ESTATE", "420.000,00");
  await control(page, "Endereço ou localização").fill("Rua das Flores, 120");
  await control(page, "Área construída (m²)").fill("120,45");
  await control(page, "Nº da conta de água").fill("000123");
  await control(page, "Nº da unidade consumidora (energia)").fill("00110");
  await button(page, "Informações complementares").click();
  await control(page, "Matrícula").fill("0123");
  await control(page, "Data de aquisição").fill("01/05/2020");
  await control(page, "Observações").fill("Doação");
  await save(page);
  await search(page, name);
  await button(page, "Ver detalhes de " + name).click();
  for (const text of ["120,45", "000123", "00110", "0123", "01/05/2020", "Doação"]) {
    await expect(dialog(page)).toContainText(text);
  }
  await button(page, "Editar bem").click();
  await control(page, "Nº da conta de água").fill("000999");
  const other = await context.newPage();
  await other.goto("/patrimonio");
  await search(other, name);
  await button(other, "Editar " + name).click();
  await control(other, "Nº da conta de água").fill("000444");
  await save(other);
  await other.close();
  await button(page, "Salvar bem").click();
  await expect(dialog(page).getByRole("alert")).toContainText("alterado");
  await expect(control(page, "Nº da conta de água")).toHaveValue("000999");
  await button(page, "Recarregar ficha").click();
  await expect(control(page, "Nº da conta de água")).toHaveValue("000444");
  await button(page, "Cancelar").click();
  await expect(button(page, "Ver detalhes de " + name)).toBeFocused();
});

test("no celular cadastra veículo, normaliza dados e bloqueia duplicidade", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const name = "Veículo " + randomUUID().slice(0, 8);
  const serial = String(parseInt(randomUUID().slice(0, 7), 16)).padStart(9, "0");
  const plate = "ABC" + serial.slice(-4);
  await create(page, name, "VEHICLE", "63.000,00");
  const first = await control(page, "Categoria").boundingBox();
  const second = await control(page, "Nome do bem").boundingBox();
  expect(first?.x).toBe(second?.x);
  expect(first!.y).toBeLessThan(second!.y);
  await control(page, "Placa").fill(plate.toLowerCase());
  await control(page, "RENAVAM").fill(serial);
  await save(page);
  const searchbox = page.getByRole("searchbox", { name: "Buscar por nome" });
  await searchbox.fill(name);
  await searchbox.press("Enter");
  await button(page, "Ver detalhes de " + name).click();
  await expect(dialog(page)).toContainText("00" + serial);
  await expect(dialog(page)).toContainText(plate);
  await downloadPdf(page, [plate, "00" + serial]);
  await button(page, "Fechar modal").click();
  await create(page, name, "VEHICLE", "63.000,00");
  await control(page, "Placa").fill(plate);
  await control(page, "RENAVAM").fill("00" + serial);
  await button(page, "Salvar bem").click();
  await expect(dialog(page).getByRole("alert")).toContainText("Já existe um veículo");
  expect(await dialog(page).evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
});

async function downloadPdf(page: Page, expected: string[]) {
  const [download, response] = await Promise.all([
    page.waitForEvent("download"),
    page.waitForResponse(res => res.url().endsWith("/api/assets/pdf")),
    button(page, "Imprimir / PDF").click(),
  ]);
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(Object.keys(response.request().postDataJSON()).sort()).toEqual(["id", "revision"]);
  expect(download.suggestedFilename()).toMatch(/^patrimonio-PAT-\d{6,}\.pdf$/);
  const { text } = await extractText(new Uint8Array(await readFile(await download.path())), { mergePages: true });
  for (const field of expected) expect(text.replace(/\s+/g, " ")).toContain(field);
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page).getByRole("status")).toContainText("download foi iniciado");
}

test("mantém a ficha após falha e emite somente a versão atual após recarregar", async ({ page, context }) => {
  const name = "Cadeiras " + randomUUID().slice(0, 8);
  await create(page, name, "FURNITURE");
  await control(page, "Quantidade").fill("30");
  await control(page, "Valor estimado").check();
  await save(page);
  await search(page, name);
  const open = button(page, "Ver detalhes de " + name);
  await open.focus();
  await page.keyboard.press("Enter");
  const print = button(page, "Imprimir / PDF");
  const downloads: string[] = [];
  page.on("download", download => downloads.push(download.suggestedFilename()));
  await page.route("**/api/assets/pdf", route => route.abort(), { times: 1 });
  await print.click();
  await expect(dialog(page).getByRole("alert")).toContainText("Tente novamente");
  await downloadPdf(page, [name, "Valor total estimado", "R$ 120,00", "R$ 3.600,00"]);
  const other = await context.newPage();
  await other.goto("/patrimonio");
  await search(other, name);
  await button(other, "Editar " + name).click();
  await control(other, "Quantidade").fill("31");
  await save(other);
  await other.close();

  await print.click();
  await expect(dialog(page).getByRole("alert")).toContainText("Recarregue a ficha");
  expect(downloads).toHaveLength(1);
  await button(page, "Recarregar ficha").click();
  await expect(dialog(page)).toContainText("R$ 3.720,00");
  await downloadPdf(page, [name, "R$ 3.720,00"]);
  expect(downloads).toHaveLength(2);
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await expect(page.getByRole("searchbox", { name: "Buscar por nome" })).toHaveValue(name);
});

test("preserva o terreno irregular após falha ao gravar e emite as medidas declaradas", async ({ page }) => {
  const name = "Terreno " + randomUUID().slice(0, 8);
  await create(page, name, "LAND", "251.000,00");
  await control(page, "Endereço ou localização").fill("Estrada das Flores");
  await control(page, "Área total (m²)").fill("325,65");
  await button(page, "Informações complementares").click();
  await control(page, "Medidas adicionais").fill("12 m de frente, 10 m de fundo");
  await page.route("**/api/assets", route => route.abort(), { times: 1 });
  await button(page, "Salvar bem").click();
  await expect(dialog(page).getByRole("alert")).toContainText("confirmar a gravação");
  await expect(control(page, "Área total (m²)")).toHaveValue("325,65");
  await save(page);
  await search(page, name);
  await button(page, "Ver detalhes de " + name).click();
  await downloadPdf(page, [name, "325,65", "12 m de frente, 10 m de fundo", "R$ 251.000,00"]);
});
