import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

type Fixture = { otherBirthdayMonth?: number; sessions: Record<string, string> };
const path = process.env.E2E_MEMBER_REPORT_FIXTURE;
const fixture: Fixture | null = path ? JSON.parse(readFileSync(path, "utf8")) : null;
test.skip(!process.env.E2E_STORAGE_STATE || !fixture?.otherBirthdayMonth || !fixture.sessions.localTreasurer,
  "Requer member-reports-local.mjs setup --birthdays --dashboard e sessões locais.");

test("administrador vê membros e crianças, alterna o ranking e expande todas as congregações", async ({ page }) => {
  await page.goto("/");
  const main = page.getByRole("main");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Abrir configurações" })).toBeHidden();
  const bell = header.getByLabel(/^Notificações/);
  await expect(bell).toHaveCSS("background-color", "rgb(242, 244, 247)");
  await bell.click();
  await expect(header.getByRole("heading", { name: "Aniversariantes" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(main.getByRole("article", { name: "Total de membros" })).toContainText("29");
  await expect(main.getByRole("article", { name: "Regionais" })).toContainText("2");
  await expect(main.getByRole("article", { name: "Congregações" })).toContainText("13");
  await expect(main.getByRole("article")).toHaveCount(3);
  await expect(main.getByRole("heading", { name: "Visão geral" })).toBeVisible();
  const genders = main.getByRole("article", { name: "Total de membros" });
  await expect(genders.getByRole("term")).toHaveText(["Masculino", "Feminino"]);
  await expect(genders.getByRole("definition")).toHaveText(["0", "28"]);
  await expect(genders.locator(".church-dashboard-distribution .unknown")).toBeHidden();
  const ranking = main.getByRole("region", { name: "Membros por congregação" });
  const roles = main.getByRole("region", { name: "Membros por cargo" });
  const bounds = async (name: string, role: "article" | "region") => {
    const box = await main.getByRole(role, { name, exact: true }).boundingBox();
    if (!box) throw new Error(`Painel ausente: ${name}`);
    return box;
  };
  const left = await bounds("Membros por congregação", "region");
  const right = await bounds("Membros por cargo", "region");
  const cards = await Promise.all(["Total de membros", "Regionais", "Congregações"]
    .map(name => bounds(name, "article")));
  expect(cards.map(card => card.height)).toEqual([175, 175, 175]);
  const composition = (await genders.locator(".church-dashboard-member-composition").boundingBox())!;
  expect(cards[0].y + cards[0].height - composition.y - composition.height).toBeCloseTo(18, 0);
  for (const name of ["Regionais", "Congregações"]) {
    const card = main.getByRole("article", { name });
    const decoration = card.locator(".church-dashboard-mini-bars");
    await expect(decoration).toBeVisible();
    await expect(decoration).toHaveAttribute("aria-hidden", "true");
    const bars = decoration.locator("i");
    await expect(bars).toHaveCount(7);
    const chart = (await decoration.boundingBox())!;
    const heading = (await card.getByRole("heading").boundingBox())!;
    const icon = (await card.locator(".church-dashboard-icon").boundingBox())!;
    const first = (await bars.first().boundingBox())!;
    const last = (await bars.last().boundingBox())!;
    expect(first.x).toBeCloseTo(heading.x, 0);
    expect(last.x + last.width).toBeCloseTo(icon.x + icon.width, 0);
    expect(chart.y + chart.height).toBeCloseTo(composition.y + composition.height, 0);
  }
  expect(cards.map(card => card.y)).toEqual(cards.map(() => cards[0].y));
  expect(left.y).toBe(right.y);
  expect(left.x).toBeCloseTo(cards[0].x, 0);
  expect(left.width / (left.width + right.width)).toBeCloseTo(0.6, 3);
  expect(cards[1].width).toBeCloseTo(cards[2].width, 0);
  await expect(genders).toHaveCSS("background-image", /linear-gradient\(108deg, rgb\(24, 46, 85\), rgb\(53, 76, 146\)\)/);
  await expect(genders.getByRole("definition").first()).toHaveCSS("color", "rgb(255, 255, 255)");
  for (const card of await main.getByRole("article", { name: /^(Regionais|Congregações)$/ }).all()) {
    await expect(card).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await expect(card).toHaveCSS("background-image", "none");
  }
  for (const panel of await main.locator(".church-dashboard-metric:visible, .church-dashboard-panel:visible").all()) {
    await expect(panel).toHaveCSS("border-width", "0px");
  }
  const roleIcon = roles.getByRole("heading").locator("svg");
  await expect(roleIcon).toHaveCSS("color", "rgb(65, 91, 165)");
  await expect(roles.locator(".church-dashboard-column-track i").first()).toHaveCSS("background-image", /rgb\(65, 91, 165\)/);
  expect(left.width).toBeCloseTo(cards[0].width, 0);
  expect(right.x).toBeCloseTo(cards[1].x, 0);
  expect(right.x + right.width).toBeCloseTo(cards[2].x + cards[2].width, 0);
  const leadingEdges = await main.getByRole("article").evaluateAll(items => items.map(item => ({
    title: item.querySelector("h2")!.getBoundingClientRect().top,
    icon: item.querySelector(".church-dashboard-icon")!.getBoundingClientRect().top,
  })));
  for (const edge of leadingEdges) {
    expect(edge.title).toBeCloseTo(leadingEdges[0].title, 0);
    expect(edge.icon).toBeCloseTo(edge.title, 0);
  }
  const labelBottom = await roles.locator(".church-dashboard-columns li > span")
    .evaluateAll(labels => Math.max(...labels.map(label => label.getBoundingClientRect().bottom)));
  const more = (await roles.getByRole("button", { name: "Ver todos (7)" }).boundingBox())!;
  expect(more.y - labelBottom).toBeLessThan(16);
  const bar = (await ranking.locator(".church-dashboard-column-track i").first().boundingBox())!;
  expect(bar.width).toBeGreaterThan(left.width * 0.4);
  await expect(ranking.getByRole("listitem")).toHaveCount(3);
  await expect(ranking.getByRole("listitem").first()).toContainText("Congregação de Teste 1");
  await expect(ranking.getByRole("listitem").first().getByText("23", { exact: true })).toBeVisible();
  await expect(roles.getByRole("listitem")).toHaveCount(4);
  await expect(roles).toContainText("22 membros sem cargo ativo");
  await ranking.getByRole("button", { name: "Ver todas (13)" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("listitem")).toHaveCount(13);
  await expect(dialog.getByRole("listitem").last().getByText("0", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(ranking.getByRole("button", { name: "Ver todas (13)" })).toBeFocused();
  await ranking.getByRole("button", { name: "Regionais" }).click();
  const regions = main.getByRole("region", { name: "Membros por regional" });
  await expect(regions.getByRole("listitem")).toHaveCount(2);
  expect(await regions.boundingBox()).toEqual(left);
  await expect(regions.getByRole("listitem").first()).toContainText("26Regional de Teste A");
  await roles.getByRole("button", { name: "Ver todos (7)" }).click();
  await expect(dialog.getByRole("listitem")).toHaveCount(7);
  await expect(dialog).toContainText("Diácono");
  await dialog.getByRole("button", { name: "Fechar modal" }).click();
  await expect(regions).toBeVisible();
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(main.getByRole("article")).toHaveCount(3);
  const compact = await regions.boundingBox();
  await regions.getByRole("button", { name: "Congregações" }).click();
  expect(await ranking.boundingBox()).toEqual(compact);
  const congregationTitle = main.getByRole("article", { name: "Congregações" }).getByRole("heading");
  await expect(congregationTitle).toBeVisible();
  expect(await congregationTitle.evaluate(el =>
    el.getBoundingClientRect().height <= parseFloat(getComputedStyle(el).lineHeight) + 1)).toBe(true);
  expect(await main.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("aniversariantes abrem em Dia e o período atualiza no celular", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/");
  const genders = page.getByRole("article", { name: "Membros por sexo" });
  await expect(genders.getByRole("term")).toHaveText(["Masculino", "Feminino", "Não informado"]);
  await expect(genders.getByRole("definition")).toHaveText(["0", "28", "1"]);
  await expect(genders.locator(".church-dashboard-distribution .unknown")).toBeVisible();
  const select = page.getByRole("combobox", { name: "Período dos aniversariantes" });
  const rows = page.getByRole("table", { name: "Aniversariantes do período" }).getByRole("row");
  const group = page.getByRole("group", { name: "Exibir ranking por" });
  await group.getByRole("button", { name: "Cargos" }).click();
  await expect(page.getByRole("heading", { name: "Membros por cargo" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Membros por congregação" })).toHaveCount(0);
  await group.getByRole("button", { name: "Regionais" }).click();
  await expect(page.getByRole("heading", { name: "Membros por regional" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Membros por cargo" })).toHaveCount(0);
  await expect(select).toHaveValue("today");
  await expect(select).toHaveCSS("border-top-style", "solid");
  await expect(select).toHaveCSS("border-top-width", "1px");
  await expect(rows).toHaveCount(3);
  const birthdayHeader = page.getByRole("columnheader", { name: "Aniversário", exact: true });
  await expect(birthdayHeader).toBeVisible();
  await expect(birthdayHeader).toHaveText("");
  const contact = rows.filter({ hasText: "ANA DE TESTE" }).getByRole("link", { name: "Abrir WhatsApp de Ana de Teste" });
  await expect(contact).toHaveAttribute("href", "https://wa.me/5511999998888");
  await expect(contact.locator("span")).toBeHidden();
  await expect(rows.filter({ hasText: "MEMBRO DE TESTE 02" }).getByRole("link")).toHaveCount(0);
  await select.selectOption("week");
  await expect(rows).toHaveCount(4);
  await select.selectOption("month");
  await expect(page).toHaveURL(/period=month/);
  await expect(select).toHaveValue("month");
  await expect(page.getByRole("heading", { name: "Membros por regional" })).toBeVisible();
  await page.reload();
  await expect(select).toHaveValue("month");
  await page.goto("/?period=week&page=999");
  await page.getByRole("link", { name: "Voltar à primeira página" }).click();
  await expect(page).toHaveURL(/\/\?period=week$/);
  await expect(rows).toHaveCount(4);
  await page.goBack();
  await expect(page.getByRole("link", { name: "Voltar à primeira página" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

for (const role of ["congregation", "localTreasurer", "localViewer"]) {
  test(`${role} vê apenas membros, cargos e aniversários da congregação`, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, storageState: fixture!.sessions[role] });
    try {
      await page.goto("/?scope=CHURCH&congregationId=outra");
      const main = page.getByRole("main");
      await expect(main.getByRole("article")).toHaveCount(1);
      await expect(main.getByRole("article", { name: "Total de membros" })).toContainText("23");
      await expect(main.getByRole("article", { name: "Total de membros" }).getByRole("definition")).toHaveText(["0", "23"]);
      await expect(main.getByRole("heading", { name: "Membros por cargo" })).toBeVisible();
      const columns = main.getByRole("region", { name: "Gráfico de colunas" }).getByRole("listitem");
      await expect(columns).toHaveCount(1);
      await expect(columns.getByText("Diácono", { exact: true })).toBeVisible();
      await expect(columns.getByText("1", { exact: true })).toBeVisible();
      await expect(main.getByText("22 membros sem cargo ativo")).toBeVisible();
      await expect(main.getByRole("columnheader")).toHaveText(role === "congregation" ? ["", "Nome", "WhatsApp"] : ["", "Nome"]);
      await expect(main.getByRole("row")).toHaveCount(3);
      await expect(main.getByRole("group", { name: "Exibir ranking por" })).toHaveCount(0);
    } finally { await page.close(); }
  });
}

test("um acesso regional não recebe os indicadores do campo", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, storageState: fixture!.sessions.region });
  try {
    await page.goto("/");
    await expect(page.getByRole("main").getByText("Seu perfil não possui indicadores disponíveis neste painel.")).toBeVisible();
    await expect(page.getByRole("main").getByRole("article")).toHaveCount(0);
  } finally { await page.close(); }
});

test("a resposta autenticada do Dashboard mantém os dados pessoais e os rankings dentro do escopo", async ({ playwright, baseURL }) => {
  for (const session of ["full", "congregation", "localTreasurer", "localViewer", "region"]) {
    const api = await playwright.request.newContext({ baseURL, storageState: fixture!.sessions[session] });
    try {
      const response = await api.get("/?period=week&scope=CHURCH&congregationId=outra");
      expect(response.status()).toBe(200);
      const html = await response.text();
      expect(html).not.toMatch(/OUTRA_IGREJA_TESTE|SEGREDO_PASTORAL_NUNCA_EXPORTAR|RG-TESTE/);
      if (session === "full" || session === "congregation") {
        expect(html).toContain("https://wa.me/5511999998888");
        expect(html).toContain("ANA DE TESTE");
      } else {
        expect(html).not.toMatch(/wa\.me|11999998888|99999-8888/);
      }
      if (session === "full") {
        expect(html).toContain("Regional de Teste B");
      } else {
        expect(html).not.toMatch(/Regional de Teste B|Congregação de Teste 2/);
        if (session === "region") expect(html).not.toMatch(/ana de teste/i);
        else expect(html).toContain("Membros por cargo");
      }
    } finally { await api.dispose(); }
  }
});
