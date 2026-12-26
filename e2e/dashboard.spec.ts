import { expect, test, type Page } from "@playwright/test";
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
  await expect(header.getByLabel(/^Notificações/)).toHaveCount(0);
  await expect(header.getByLabel("Menu do perfil")).toBeVisible();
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
  await expect(genders.locator(".church-dashboard-metric-value")).toHaveCSS("margin-top", "14px");
  await expect(genders.locator(".church-dashboard-member-composition")).toHaveCSS("border-top", "1px solid rgba(255, 255, 255, 0.22)");
  expect(cards.map(card => card.y)).toEqual(cards.map(() => cards[0].y));
  expect(left.y).toBe(right.y);
  expect(left.x).toBeCloseTo(cards[0].x, 0);
  expect(left.width / (left.width + right.width)).toBeCloseTo(0.6, 3);
  expect(cards[1].width).toBeCloseTo(cards[2].width, 0);
  await expect(genders).toHaveCSS("background-image", /linear-gradient\(108deg, rgb\(24, 46, 85\), rgb\(53, 76, 146\)\)/);
  await expect(genders.getByRole("definition").first()).toHaveCSS("color", "rgb(255, 255, 255)");
  for (const card of await main.getByRole("article", { name: /^(Regionais|Congregações)$/ }).all()) {
    await expect(card.locator(".church-dashboard-mini-bars")).toHaveCount(0);
    const heading = (await card.getByRole("heading").boundingBox())!;
    const value = (await card.locator(".church-dashboard-metric-value").boundingBox())!;
    expect(value.y).toBeGreaterThan(heading.y + heading.height);
    await expect(card).toHaveCSS("background-color", "rgba(65, 91, 165, 0.1)");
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
  const leadingEdges = await main.locator(".church-dashboard-organization").evaluateAll(items => items.map(item => ({
    title: item.querySelector("h2")!.getBoundingClientRect().top,
    icon: item.querySelector(".church-dashboard-icon")!.getBoundingClientRect().top,
  })));
  expect(leadingEdges[0]).toEqual(leadingEdges[1]);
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

for (const width of [320, 390, 820]) {
  test(`Visão Geral móvel organiza indicadores, ranking e navegação a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    const main = page.getByRole("main");
    const header = page.getByRole("banner");
    await expect(header.getByLabel("Menu do perfil")).toBeVisible();
    await expect(header).toHaveCSS("background-image", /linear-gradient.*53, 75, 142.*65, 91, 165/);
    await expect(main).toHaveCSS("border-top-left-radius", "24px");
    await expect(page.locator('head meta[name="theme-color"][media="(max-width: 1023px)"]')).toHaveAttribute("content", "#354B8E");
    await expect(page.locator("[data-app-shell]:visible")).toHaveCSS("background-color", "rgb(255, 255, 255)");
    const profile = header.getByLabel("Menu do perfil");
    await expect(profile.locator("small:visible")).toHaveText("Administrador");
    const firstName = profile.locator("strong:visible");
    await expect(firstName).toHaveText(/^\S+$/);
    await expect(firstName).toHaveCSS("font-size", "14px");
    await expect(firstName).toHaveCSS("line-height", "22px");
    await expect(firstName).toHaveCSS("color", "rgb(255, 255, 255)");
    const role = profile.locator("small:visible");
    await expect(role).toHaveCSS("font-size", "11px");
    expect((await firstName.boundingBox())!.y).toBeLessThan((await role.boundingBox())!.y);
    await expect(header.getByLabel(/^Notificações/)).toHaveCount(0);
    await expect(main.getByRole("heading", { level: 1 })).toHaveCount(0);
    const birthdayPanel = main.getByRole("region", { name: "Aniversariantes", exact: true });
    const period = birthdayPanel.getByRole("combobox", { name: "Período dos aniversariantes" });
    await expect(period).toBeVisible();
    await expect(period).toHaveCSS("width", "88px");
    const birthdayTitle = birthdayPanel.getByRole("heading", { name: "Aniversariantes" });
    expect(await birthdayTitle.evaluate(el => el.clientHeight <= parseFloat(getComputedStyle(el).lineHeight) + 1)).toBe(true);
    const ranking = main.getByRole("region", { name: "Membros por congregação" });
    for (const property of ["padding", "margin-bottom", "box-shadow", "border-radius"]) {
      await expect(birthdayPanel).toHaveCSS(property, await ranking.evaluate((el, prop) => getComputedStyle(el).getPropertyValue(prop), property));
    }
    const birthdays = main.getByRole("list", { name: "Aniversariantes do período" });
    await expect(birthdays.getByRole("listitem")).toHaveCount(2);
    await expect(birthdays.locator("time").first()).toBeVisible();
    const contact = birthdays.getByRole("link", { name: "Abrir WhatsApp de Ana de Teste" });
    await expect(contact.getByText("WhatsApp", { exact: true })).toBeVisible();
    await expect(contact).toHaveAttribute("href", "https://wa.me/5511999998888");
    const contactBox = await contact.boundingBox();
    expect(contactBox?.height).toBeGreaterThanOrEqual(44);
    expect(contactBox?.width).toBeGreaterThanOrEqual(44);
    expect(await birthdays.evaluate(list => list.scrollWidth <= list.clientWidth)).toBe(true);
    await expect(main.getByRole("article")).toHaveCount(3);
    const total = main.getByRole("article", { name: "Total de membros" });
    await expect(total.getByRole("term")).toHaveText(["Masculino", "Feminino"]);
    await expect(total.getByRole("definition")).toHaveText(["0", "28"]);
    const [hero, regions, congregations] = await Promise.all((await main.getByRole("article").all()).map(card => card.boundingBox()));
    await expect(total).toHaveCSS("padding", "36px");
    expect(hero!.height).toBeGreaterThanOrEqual(200);
    expect(regions!.y).toBeGreaterThanOrEqual(hero!.y + hero!.height);
    expect(regions!.y).toBe(congregations!.y);
    expect(regions!.width).toBeCloseTo(congregations!.width, 0);
    expect(regions!.height).toBe(congregations!.height);
    expect(hero!.x + hero!.width).toBeCloseTo(congregations!.x + congregations!.width, 0);
    await expect(total).toHaveCSS("background-image", "none");
    await expect(total).toHaveCSS("background-color", "rgba(65, 91, 165, 0.1)");
    await expect(total).toHaveCSS("box-shadow", "none");
    await expect(main.getByRole("region", { name: "Membros por congregação" })).toHaveCSS("box-shadow", "rgba(31, 47, 75, 0.23) 0px 3px 14px 0px");
    await expect(total.locator(".church-dashboard-metric-value")).toHaveCSS("color", "rgb(53, 75, 142)");
    for (const name of ["Regionais", "Congregações"]) {
      const card = main.getByRole("article", { name, exact: true });
      await expect(card).toHaveCSS("background-color", "rgba(65, 91, 165, 0.1)");
      await expect(card).toHaveCSS("box-shadow", "none");
      await expect(card.locator(".church-dashboard-mini-bars")).toHaveCount(0);
      const icon = card.locator("svg");
      const value = card.locator(".church-dashboard-metric-value");
      const label = card.getByRole("heading");
      await expect(icon).toHaveAttribute("stroke-width", "1.4");
      await expect(value).toHaveCSS("color", "rgb(16, 24, 40)");
      const [iconBox, valueBox, labelBox] = await Promise.all([icon.boundingBox(), value.boundingBox(), label.boundingBox()]);
      await expect(card).toHaveCSS("padding", "36px");
      expect(labelBox!.height).toBe(18);
      expect(iconBox!.width).toBe(28);
      expect(iconBox!.y).toBeCloseTo(width === 820 ? labelBox!.y : valueBox!.y, 0);
      expect(iconBox!.x).toBeGreaterThan(valueBox!.x);
      expect(labelBox!.x).toBeCloseTo(valueBox!.x, 0);
      expect(valueBox!.y).toBeGreaterThan(labelBox!.y + labelBox!.height);
    }
    const tabs = main.getByRole("group", { name: "Exibir ranking por" });
    await expect(tabs).toHaveCSS("box-shadow", "none");
    await expect(main.getByRole("region", { name: "Membros por congregação" })).toHaveCSS("margin-bottom", "32px");
    expect((await tabs.boundingBox())!.y - (regions!.y + regions!.height)).toBeGreaterThanOrEqual(24);
    for (const tab of ["Regionais", "Cargos", "Congregações"]) {
      const button = tabs.getByRole("button", { name: tab });
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      const plot = main.locator(".church-dashboard-plot:visible");
      expect(await plot.getByRole("listitem").count()).toBeLessThanOrEqual(5);
      expect(await plot.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
    }
    await main.getByRole("button", { name: "Ver todas (13)" }).click();
    await expect(page.getByRole("dialog").getByRole("listitem")).toHaveCount(13);
    await page.keyboard.press("Escape");
    const nav = page.getByRole("navigation", { name: "Navegação inferior" });
    await expect(nav.getByRole("link")).toHaveText(["Visão Geral", "Membros", "Financeiro", "Perfil"]);
    await expect(nav.getByRole("link", { name: "Visão Geral" })).toHaveAttribute("aria-current", "page");
    const home = nav.getByRole("link", { name: "Visão Geral" });
    const members = nav.getByRole("link", { name: "Membros" });
    expect(await home.locator("span").evaluate(el => getComputedStyle(el).color))
      .toEqual(await members.locator("span").evaluate(el => getComputedStyle(el).color));
    expect(await home.locator("svg").evaluate(el => getComputedStyle(el).color))
      .not.toEqual(await members.locator("svg").evaluate(el => getComputedStyle(el).color));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("navega entre membros, perfil e financeiro pelo rodapé do celular", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Navegação inferior" });
  await nav.getByRole("link", { name: "Membros" }).click();
  await expect(nav.getByRole("link", { name: "Membros" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("banner")).toHaveCSS("background-image", /linear-gradient.*53, 75, 142.*65, 91, 165/);
  await expect(page).toHaveURL(/\/membros$/);
  await expect(page.locator('head meta[name="theme-color"][media="(max-width: 1023px)"]')).toHaveAttribute("content", "#354B8E");
  await nav.getByRole("link", { name: "Perfil" }).click();
  await expect(nav.getByRole("link", { name: "Perfil" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Meu perfil" })).toBeHidden();
  await expect(page.getByRole("heading", { name: "Dados pessoais" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Áreas administrativas" })).toHaveCount(0);
  await nav.getByRole("link", { name: "Financeiro" }).click();
  await expect(page.getByRole("navigation", { name: "Navegação financeira mobile" })).toBeVisible();
  await expect(nav).toHaveCount(0);
});

test("atalho de WhatsApp na lista móvel abre a conversa do aniversariante", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.route("https://wa.me/**", route => route.fulfill({ status: 200, body: "" }));
  await page.goto("/");
  const list = page.getByRole("list", { name: "Aniversariantes do período" });
  const contact = list.getByRole("link", { name: "Abrir WhatsApp de Ana de Teste" });
  await expect(contact).toHaveText("WhatsApp");
  await expect(contact).toHaveAttribute("rel", "noopener noreferrer");
  await expect(list.getByRole("listitem").filter({ hasText: /membro de teste 02/i }).getByRole("link")).toHaveCount(0);
  const [conversation] = await Promise.all([context.waitForEvent("page"), contact.click()]);
  await expect(conversation).toHaveURL("https://wa.me/5511999998888");
  await conversation.close();
  await page.getByRole("combobox", { name: "Período dos aniversariantes" }).selectOption("week");
  await expect(list.getByRole("listitem")).toHaveCount(3);
});

test("aniversariantes abrem em Dia e o período atualiza no desktop", async ({ page }) => {
  await page.goto("/");
  const select = page.getByRole("combobox", { name: "Período dos aniversariantes" });
  const rows = page.getByRole("table", { name: "Aniversariantes do período" }).getByRole("row");
  await page.getByRole("group", { name: "Exibir ranking por" }).getByRole("button", { name: "Regionais" }).click();
  await expect(select).toHaveValue("today");
  await expect(select).toHaveCSS("border-top-style", "solid");
  await expect(select).toHaveCSS("border-top-width", "1px");
  await expect(rows).toHaveCount(3);
  const birthdayHeader = page.getByRole("columnheader", { name: "Aniversário", exact: true });
  await expect(birthdayHeader).toBeVisible();
  await expect(birthdayHeader).toHaveText("");
  const contact = rows.filter({ hasText: "ANA DE TESTE" }).getByRole("link", { name: "Abrir WhatsApp de Ana de Teste" });
  await expect(contact).toHaveAttribute("href", "https://wa.me/5511999998888");
  await expect(contact.locator("span")).toBeVisible();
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
      await page.setViewportSize({ width: 390, height: 844 });
      const list = main.getByRole("list", { name: "Aniversariantes do período" });
      await expect(list.getByRole("listitem")).toHaveCount(2);
      await expect(list.getByRole("link", { name: /Abrir WhatsApp/ })).toHaveCount(role === "congregation" ? 1 : 0);
      await expect(main.getByRole("group", { name: "Exibir ranking por" })).toHaveCount(0);
    } finally { await page.close(); }
  });
}

test("um secretário com acesso à igreja não recebe os indicadores do campo", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, storageState: fixture!.sessions.limited });
  try {
    await page.goto("/");
    await expect(page.getByRole("main").getByText("Seu perfil não possui indicadores disponíveis neste painel.")).toBeVisible();
    await expect(page.getByRole("main").getByRole("article")).toHaveCount(0);
  } finally { await page.close(); }
});

test("a resposta autenticada do Dashboard mantém os dados pessoais e os rankings dentro do escopo", async ({ playwright, baseURL }) => {
  for (const session of ["full", "congregation", "localTreasurer", "localViewer", "limited"]) {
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
        if (session === "limited") expect(html).not.toMatch(/ana de teste/i);
        else expect(html).toContain("Membros por cargo");
      }
    } finally { await api.dispose(); }
  }
});

test("rodapé mobile mostra o destino no toque e respeita a última aba escolhida", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let releaseMembers!: () => void;
  let releaseProfile!: () => void;
  const membersGate = new Promise<void>(resolve => { releaseMembers = resolve; });
  const profileGate = new Promise<void>(resolve => { releaseProfile = resolve; });
  await page.route("**/*", async route => {
    if (route.request().headers().rsc) {
      const path = new URL(route.request().url()).pathname;
      if (path === "/membros") await membersGate;
      if (path === "/perfil") await profileGate;
    }
    await route.continue();
  });
  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const nav = page.getByRole("navigation", { name: "Navegação inferior" });
    await expect(page.getByRole("article", { name: "Total de membros" })).toBeVisible();
    await page.evaluate(() => scrollTo({ top: 400, behavior: "instant" }));
    const members = nav.getByRole("link", { name: "Membros" });
    await members.click();
    await expect(members).toHaveAttribute("aria-current", "page");
    await expect(page.locator('main [data-screen="members"]')).toBeInViewport();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    const profile = nav.getByRole("link", { name: "Perfil" });
    await profile.click();
    await expect(profile).toHaveAttribute("aria-current", "page");
    await expect(page.getByLabel("Carregando perfil").filter({ visible: true })).toBeInViewport();
    releaseProfile();
    releaseMembers();
    await expect(page).toHaveURL(/\/perfil$/);
    await expect(page.getByRole("heading", { name: "Dados pessoais" })).toBeVisible();
    const header = (await page.getByRole("banner").boundingBox())!;
    const form = (await page.locator("main form").boundingBox())!;
    expect(form.y - header.y - header.height).toBeCloseTo(24, 0);
    const title = page.getByRole("heading", { name: "Segurança da conta" });
    const lines = await title.evaluate(el => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getClientRects().length;
    });
    expect(lines).toBe(1);
  } finally {
    releaseProfile();
    releaseMembers();
  }
});

test.describe("primeiro quadro da navegação mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });

  async function holdDestination(page: Page, path: string) {
    const gate = Promise.withResolvers<void>();
    await page.route(url => url.pathname === path, async route => {
      if (route.request().headers().rsc) await gate.promise;
      await route.continue();
    });
    return gate.resolve;
  }

  test("Novo membro mantém o skeleton do cadastro até o formulário aparecer", async ({ page }) => {
    const release = await holdDestination(page, "/membros/novo");
    try {
      await page.goto("/membros");
      const add = page.getByRole("link", { name: "Novo membro" });
      const frames = await add.evaluateHandle(link => {
        const unexpected = new Set<string>();
        let frame = 0;
        function sample() {
          for (const el of document.querySelectorAll("main .app-page-skeleton, main [data-screen]")) {
            if (el.getClientRects().length && el.getAttribute("data-screen") !== "newMember") {
              unexpected.add(el.getAttribute("data-screen") ?? "genérico");
            }
          }
          frame = requestAnimationFrame(sample);
        }
        link.addEventListener("click", () => { frame = requestAnimationFrame(sample); }, { once: true });
        return () => { cancelAnimationFrame(frame); return Array.from(unexpected); };
      });
      await add.click();
      await expect(page.locator('main [data-screen="newMember"]')).toBeInViewport();
      release();
      await expect(page.locator("[data-member-form]")).toBeVisible();
      expect(await frames.evaluate(stop => stop())).toEqual([]);
    } finally { release(); }
  });

  test("entrar no Financeiro troca o rodapé e a cor antes da resposta", async ({ page }) => {
    const release = await holdDestination(page, "/financeiro");
    try {
      await page.goto("/");
      const nav = page.getByRole("navigation", { name: "Navegação inferior" });
      await nav.getByRole("link", { name: "Financeiro" }).click();
      await expect(page.locator('[data-finance-entry]:visible')).toBeInViewport();
      await expect(page.locator('head meta[name="theme-color"]')).toHaveAttribute("content", "#0B3D32");
      await expect(nav).toBeHidden();
    } finally { release(); }
    await expect(page.locator(".finance-overview")).toBeVisible();
  });

  test("voltar ao Administrativo troca o rodapé e a cor antes da resposta", async ({ page }) => {
    const release = await holdDestination(page, "/");
    try {
      await page.goto("/financeiro");
      const nav = page.getByRole("navigation", { name: "Navegação financeira mobile" });
      await nav.getByRole("button", { name: "Mais" }).click();
      const back = nav.getByRole("link", { name: "Voltar ao sistema" });
      const firstFrame = await back.evaluateHandle(link => {
        const painted = new Promise<boolean>(resolve => {
          link.addEventListener("click", () => requestAnimationFrame(() => {
            resolve(Boolean(document.querySelector(".mobile-return-status")?.getBoundingClientRect().height));
          }), { once: true });
        });
        return () => painted;
      });
      await back.click();
      expect(await firstFrame.evaluate(read => read())).toBe(true);
      await expect(page.getByRole("status").filter({ hasText: "Abrindo Visão Geral…" })).toBeInViewport();
      await expect(page.locator('[data-admin-shell] [data-screen="dashboard"]:visible')).toBeInViewport();
      await expect(page.getByRole("navigation", { name: "Navegação inferior" }).getByRole("link", { name: "Visão Geral" })).toHaveAttribute("aria-current", "page");
      await expect(page.getByLabel("Menu do perfil")).toBeVisible();
      await expect(page.locator('head meta[name="theme-color"][media="(max-width: 1023px)"]')).toHaveAttribute("content", "#354B8E");
      await expect(nav).toBeHidden();
      const frames = await page.evaluateHandle(() => {
        let lostNavigation = false;
        let frame = 0;
        function sample() {
          const selected = document.querySelectorAll('[data-admin-shell] nav a[href="/"][aria-current="page"]');
          if (![...selected].some(link => link.getClientRects().length)) lostNavigation = true;
          frame = requestAnimationFrame(sample);
        }
        sample();
        return () => { cancelAnimationFrame(frame); return lostNavigation; };
      });
      release();
      await expect(page.getByRole("article", { name: "Total de membros" })).toBeVisible();
      expect(await frames.evaluate(stop => stop())).toBe(false);
      await expect(page.getByText("Abrindo Visão Geral…", { exact: true })).toBeHidden();
    } finally { release(); }
  });
});
