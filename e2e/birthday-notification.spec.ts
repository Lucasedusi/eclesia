import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const path = process.env.E2E_MEMBER_REPORT_FIXTURE;
const fixture = path ? JSON.parse(readFileSync(path, "utf8")) : null;
test.skip(!process.env.E2E_STORAGE_STATE || !fixture?.otherBirthdayMonth, "Requer sessões locais de member-reports-local.mjs setup --birthdays.");

const endpoint = "**/api/members/birthdays/today*";
const pageUrl = "/membros/aniversariantes";

for (const width of [390, 1440]) {
  test(`carrega a prévia uma vez e mostra o atalho só no desktop em ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 844 });
    const gate = Promise.withResolvers<void>();
    const views: (string | null)[] = [];
    await page.route(endpoint, async route => {
      views.push(new URL(route.request().url()).searchParams.get("view"));
      await gate.promise;
      await route.continue();
    });
    await page.goto(pageUrl);
    const header = page.getByRole("banner");
    const bell = header.getByLabel(/^Notificações/);
    const panel = header.locator("details[open]");
    const shortcut = panel.getByRole("link", { name: "Ver Lista de Aniversariantes" });
    try {
      await expect.poll(() => views.length).toBe(1);
      await bell.click();
      await expect(panel.getByRole("status", { name: "Carregando aniversariantes" })).toBeVisible();
      await expect(shortcut).toBeVisible({ visible: width >= 1024 });
      await expect(panel.getByText("Nenhum aniversariante hoje.")).toHaveCount(0);
      await panel.locator('[aria-label="Aniversariantes"]').screenshot({ path: info.outputPath("carregando.png"), animations: "disabled" });
    } finally { gate.resolve(); }
    await expect(panel.getByRole("listitem")).toHaveCount(2);
    await expect(panel.getByRole("link", { name: /Abrir WhatsApp/ })).toHaveCount(1);
    await expect(shortcut).toBeVisible({ visible: width >= 1024 });
    await panel.locator('[aria-label="Aniversariantes"]').screenshot({ path: info.outputPath("sino.png"), animations: "disabled" });
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await bell.click();
    await expect(panel.getByRole("listitem")).toHaveCount(2);
    await panel.getByRole("button", { name: "Limpar notificações de hoje" }).click();
    await page.reload();
    await bell.click();
    await expect(panel.getByRole("status")).toHaveText("Notificações de hoje limpas.");
    await expect(shortcut).toBeVisible({ visible: width >= 1024 });
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await bell.click();
    await bell.click();
    await expect(panel.getByRole("status")).toHaveText("Notificações de hoje limpas.");
    expect(views).toEqual(["list"]);
  });
}

test("permite tentar novamente após tempo limite e erro temporário sem sair do painel", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install();
  const gate = Promise.withResolvers<void>();
  let calls = 0;
  await page.route(endpoint, async route => {
    if (++calls === 1) {
      await gate.promise;
      await route.fulfill({ json: { count: 0, items: [] } });
    } else if (calls === 2) await route.fulfill({ status: 503 });
    else await route.continue();
  });
  await page.goto(pageUrl);
  const header = page.getByRole("banner");
  const retry = header.getByRole("button", { name: "Tentar novamente" });
  try {
    await expect.poll(() => calls).toBe(1);
    await header.getByLabel(/^Notificações/).click();
    await expect(header.getByRole("status", { name: "Carregando aniversariantes" })).toBeVisible();
    await page.clock.fastForward(10_100);
    await expect(retry).toBeVisible();
    await expect(header.getByRole("link", { name: "Ver Lista de Aniversariantes" })).toBeHidden();
    await header.locator('[aria-label="Aniversariantes"]').screenshot({ path: info.outputPath("erro-sino.png"), animations: "disabled" });
    await retry.click();
    await expect.poll(() => calls).toBe(2);
    await expect(header.getByText(/Não foi possível consultar/)).toBeVisible();
    await retry.click();
    await expect(header.getByRole("listitem")).toHaveCount(2);
  } finally { gate.resolve(); }
  await expect(retry).toHaveCount(0);
  expect(calls).toBe(3);
});

test("renova silenciosamente apenas com o painel aberto e visível e respeita a limpeza", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-09T16:00:00Z") });
  let calls = 0;
  const gate = Promise.withResolvers<void>();
  await page.route(endpoint, async route => {
    const count = ++calls;
    if (count === 2) await gate.promise;
    await route.fulfill({ json: { day: "9 de dezembro de 2026", count,
      items: Array.from({ length: count }, (_, i) => ({ id: String(i), name: "Teste", congregation: null, whatsapp: null })) } });
  });
  await page.goto(pageUrl);
  const header = page.getByRole("banner");
  const bell = header.getByLabel(/^Notificações/);
  const items = header.getByRole("listitem");
  await expect(bell).toHaveAttribute("aria-label", /1 aniversariante/);
  await bell.click();
  try {
    await expect(items).toHaveCount(1);
    await page.clock.fastForward(60_100);
    await expect.poll(() => calls).toBe(2);
    await expect(items).toHaveCount(1);
    await expect(header.getByRole("status", { name: "Carregando aniversariantes" })).toHaveCount(0);
  } finally { gate.resolve(); }
  await expect(items).toHaveCount(2);
  await bell.click();
  await page.clock.fastForward(120_000);
  expect(calls).toBe(2);
  await bell.click();
  await expect(items).toHaveCount(3);
  const visibility = (hidden: boolean) => page.evaluate(value => {
    Object.defineProperty(document, "hidden", { configurable: true, value });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
  await visibility(true);
  await page.clock.fastForward(120_000);
  expect(calls).toBe(3);
  await visibility(false);
  await expect(items).toHaveCount(4);
  await header.getByRole("button", { name: "Limpar notificações de hoje" }).click();
  await page.clock.fastForward(120_000);
  await expect(header.getByRole("status")).toHaveText("Notificações de hoje limpas.");
  expect(calls).toBe(4);
});

test("preserva a lista durante a renovação e remove os dados ao perder acesso", async ({ page }) => {
  const gate = Promise.withResolvers<void>();
  let calls = 0;
  await page.route(endpoint, async route => {
    if (++calls === 1) return route.continue();
    await gate.promise;
    await route.fulfill({ status: 403 });
  });
  await page.clock.setFixedTime(new Date("2026-12-09T15:00:00Z"));
  await page.goto(pageUrl);
  const header = page.getByRole("banner");
  const bell = header.getByLabel(/^Notificações/);
  await expect(bell).toHaveAttribute("aria-label", /2 aniversariantes/);
  await bell.click();
  try {
    await expect(header.getByRole("listitem")).toHaveCount(2);
    await page.clock.setFixedTime(new Date("2026-12-09T15:01:05Z"));
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect.poll(() => calls).toBe(2);
    await expect(header.getByRole("listitem")).toHaveCount(2);
  } finally { gate.resolve(); }
  await expect(bell).toHaveCount(0);
  await expect(header.getByRole("listitem")).toHaveCount(0);
});

test("renova o dia de São Paulo mesmo depois de limpar e não mostra os dados antigos", async ({ page }) => {
  const gate = Promise.withResolvers<void>();
  let calls = 0;
  await page.clock.setFixedTime(new Date("2026-12-10T02:59:45Z"));
  await page.route(endpoint, async route => {
    if (++calls === 1) return route.fulfill({ json: { day: "9 de dezembro de 2026", count: 1,
      items: [{ id: "1", name: "Teste", congregation: null, whatsapp: null }] } });
    await gate.promise;
    await route.fulfill({ json: { day: "10 de dezembro de 2026", count: 0, items: [] } });
  });
  await page.goto(pageUrl);
  const header = page.getByRole("banner");
  const bell = header.getByLabel(/^Notificações/);
  await expect(bell).toHaveAttribute("aria-label", /1 aniversariante/);
  await bell.click();
  await header.getByRole("button", { name: "Limpar notificações de hoje" }).click();
  await page.clock.setFixedTime(new Date("2026-12-10T03:00:05Z"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  try {
    await expect(header.getByRole("status", { name: "Carregando aniversariantes" })).toBeVisible();
    await expect(header.getByRole("listitem")).toHaveCount(0);
  } finally { gate.resolve(); }
  await expect(header.getByRole("status")).toHaveText("Nenhum aniversariante hoje.");
  expect(calls).toBe(2);
});

test("limpar em outra aba cancela a prévia e impede que a resposta devolva os contatos", async ({ page, context }) => {
  const other = await context.newPage();
  const gate = Promise.withResolvers<void>();
  const requested = page.waitForRequest(endpoint);
  await page.route(endpoint, async route => {
    await gate.promise;
    await route.continue();
  });
  await page.goto(pageUrl);
  await requested;
  const header = page.getByRole("banner");
  await header.getByLabel(/^Notificações/).click();
  try {
    await other.goto(pageUrl);
    const second = other.getByRole("banner");
    await second.getByLabel(/^Notificações/).click();
    await second.getByRole("button", { name: "Limpar notificações de hoje" }).click();
    await expect(header.getByRole("status")).toHaveText("Notificações de hoje limpas.");
  } finally { gate.resolve(); }
  await expect(header.getByRole("listitem")).toHaveCount(0);
  await expect(header.getByRole("button", { name: "Limpar notificações de hoje" })).toBeDisabled();
});

test("permite rolar a prévia sem mostrar o atalho no celular na horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 320 });
  await page.route(endpoint, route => route.fulfill({ json: { day: "9 de dezembro de 2026", count: 25,
    items: Array.from({ length: 20 }, (_, i) => ({ id: String(i), name: "Teste", congregation: null, whatsapp: null })) } }));
  await page.goto("/");
  const header = page.getByRole("banner");
  await header.getByLabel(/^Notificações/).click();
  await expect(header.getByRole("listitem")).toHaveCount(20);
  await expect(header.getByRole("link", { name: "Ver Lista de Aniversariantes" })).toBeHidden();
  const last = header.getByRole("listitem").last();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("main").getByRole("region", { name: "Aniversariantes", exact: true })).toBeVisible();
});

test("a prévia respeita o acesso selecionado e não envia contatos ao leitor", async ({ browser, baseURL }) => {
  const viewer = await browser.newContext({ baseURL, storageState: fixture.sessions.viewer });
  try {
    const url = "/api/members/birthdays/today?view=list";
    const response = await viewer.request.get(url);
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-store");
    const { items } = await response.json();
    expect(items).toHaveLength(2);
    for (const item of items) expect(item.whatsapp).toBeNull();
    const mismatch = await viewer.request.get(url, { headers: { "X-Eklesias-Access": "outro-acesso" } });
    expect(mismatch.status()).toBe(403);
    expect(await mismatch.text()).toBe("");
  } finally { await viewer.close(); }
});
