import { test, expect, type Page } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

test.use({ serviceWorkers: "block" });
test.beforeEach(() => {
  test.skip(process.env.E2E_BASE_URL !== "http://127.0.0.1:3268", "Disposable finance lab only");
  expect(process.env.NEXT_PUBLIC_SUPABASE_URL).toBe("http://127.0.0.1:56321");
  expect(process.env.E2E_FINANCE_FIXTURE).toBe("tmp/finance-e2e-fixture.json");
});
const fixture = () => JSON.parse(readFileSync("tmp/finance-e2e-fixture.json", "utf8"));
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const list = (unit: string, name: string, month = "2026-10") =>
  `/financeiro/lancamentos?unidade=${unit}&mes=${month}&search=${encodeURIComponent(name)}`;
const focus = (page: Page) => page.evaluate(() => {
  window.dispatchEvent(new Event("focus"));
  document.dispatchEvent(new Event("visibilitychange"));
});
const ready = async (page: Page) => {
  await expect(button(page, "Nova entrada")).toBeVisible();
  await expect(page.locator("main:visible .finance-transaction-results")).toHaveAttribute("aria-busy", "false");
};
function authenticated(role: "admin" | "treasurer") {
  const state = JSON.parse(readFileSync(`tmp/finance-${role}-session.json`, "utf8"));
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: { getAll: () => state.cookies, setAll: () => {} },
  });
}
async function writeAs(role: "admin" | "treasurer", name: string, transaction?: string) {
  const f = fixture();
  const fields = {
    direction: "INCOME", cashboxId: f.boxes[f.unitId].cash, paymentMethodId: f.cashMethod,
    contributor: { kind: "UNREGISTERED", name }, issueReceipt: true,
  };
  const item = { categoryId: f.offeringId, departmentId: f.departmentId, amountCents: transaction ? 222 : 111 };
  const payload = transaction
    ? { kind: "CORRECT_TRANSACTION", id: transaction, expectedRevision: 1, reason: "Correção local",
        replacement: { ...fields, date: "2026-09-30", referenceMonth: "2026-09", item } }
    : { ...fields, kind: "RECORD", mode: "SINGLE", date: "2026-10-02", items: [item] };
  const result = await authenticated(role).rpc("execute_finance_command", { p_church_id: f.churchId,
    p_payload: { ...payload, congregationId: f.unitId, operationKey: randomUUID() } });
  expect(Boolean(result.error)).toBe(false);
  return result.data.transactionIds[0] as string;
}
async function submit(page: Page, name: string) {
  const f = fixture();
  await page.goto(list(f.unitId, name));
  await button(page, "Nova entrada").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Data", { exact: true }).fill("2026-10-13");
  await dialog.getByRole("combobox", { name: "Caixa ou conta" }).selectOption(f.boxes[f.unitId].cash);
  await dialog.getByRole("combobox", { name: /Identificação/ }).selectOption("UNREGISTERED");
  await dialog.getByLabel("Nome da pessoa", { exact: true }).fill(name);
  await dialog.getByRole("combobox", { name: "Categoria", exact: true }).selectOption(f.offeringId);
  await dialog.getByLabel("Valor (R$)", { exact: true }).fill("1,23");
  await dialog.getByRole("button", { name: "Salvar e fechar", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("row").filter({ hasText: name })).toHaveCount(1);
}

for (const editing of [false, true]) {
  test("confirmed write updates a sibling tab" + (editing ? " after its edit finishes" : ""), async ({ page, context }) => {
    const name = "Aba " + randomUUID();
    await page.goto(list(fixture().unitId, name));
    await ready(page);
    const row = page.getByRole("row").filter({ hasText: name });
    await expect(row).toHaveCount(0);
    const draft = page.getByRole("dialog").getByLabel("Valor (R$)", { exact: true });
    if (editing) {
      await button(page, "Nova entrada").click();
      await draft.fill("7,89");
    }
    const writer = await context.newPage();
    await submit(writer, name);
    if (editing) {
      await expect(page.getByText(/Atualização pendente/)).toHaveCount(0);
      await expect(draft).toHaveValue("7,89");
      await expect(row).toHaveCount(0);
      page.once("dialog", prompt => prompt.accept());
      await page.getByLabel("Fechar modal").click();
    }
    await expect(row).toHaveCount(1);
    await expect(page.getByText(/Atualização pendente/)).toHaveCount(0);
  });
}

const invalidate = (page: Page) => page.evaluate(() => {
  window.dispatchEvent(new StorageEvent("storage", { key: "eclesia:finance:invalidate", newValue: "refresh" }));
});

function watchReads(page: Page) {
  const counts = { lists: 0, actions: 0 };
  page.on("request", request => {
    const h = request.headers();
    if (!request.url().includes("/financeiro/lancamentos") || h["next-router-prefetch"]) return;
    if (h.rsc && request.method() === "GET") counts.lists++;
    if (h["next-action"]) counts.actions++;
  });
  return counts;
}

test("short returns do not slide the window and time alone does not poll", async ({ page }) => {
  await page.clock.install();
  await page.goto(list(fixture().unitId, "Janela de atualização"));
  await ready(page);
  const reads = watchReads(page);
  for (let i = 0; i < 10; i++) {
    await page.clock.fastForward(1900);
    await focus(page);
    await page.clock.fastForward(200);
  }
  await page.clock.fastForward(12000);
  expect(reads.lists).toBe(0);
  await focus(page);
  await focus(page);
  await expect.poll(() => reads.lists).toBe(1);
  await expect(page.locator("main.finance-main:visible")).toHaveAttribute("aria-busy", "false");
  await page.clock.fastForward(3000);
  await invalidate(page);
  await focus(page);
  await expect.poll(() => reads.lists).toBe(2);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await expect.poll(() => reads.lists).toBe(3);
  expect(reads.actions).toBe(0);
});

test("a signal received during a refresh survives focus and triggers one follow-up", async ({ page }) => {
  await page.goto(list(fixture().unitId, "Retorno em andamento"));
  await ready(page);
  const reads = watchReads(page);
  const release = Promise.withResolvers<void>();
  await page.route("**/financeiro/lancamentos?**", async route => {
    if (route.request().headers().rsc) await release.promise;
    await route.continue();
  });
  try {
    await invalidate(page);
    await expect.poll(() => reads.lists).toBe(1);
    await invalidate(page);
    await focus(page);
    await page.waitForTimeout(250);
    expect(reads.lists).toBe(1);
  } finally { release.resolve(); }
  await expect.poll(() => reads.lists).toBe(2);
  await page.waitForTimeout(300);
  expect(reads.lists).toBe(2);
});

test("resuming with an untouched desktop form silently refreshes once on close", async ({page}) => {
  await page.clock.install();
  await page.goto(list(fixture().unitId, "Retomada sem edição"));
  await ready(page);
  await button(page, "Nova entrada").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.clock.fastForward(30001);
  let reads = 0;
  page.on("request", request => {
    if (request.method() === "GET" && request.headers().rsc &&
      !request.headers()["next-router-prefetch"] && request.url().includes("/financeiro/lancamentos")) reads++;
  });
  await focus(page);
  await focus(page);
  await page.waitForTimeout(360);
  await expect(page.getByText(/Atualização pendente/)).toHaveCount(0);
  expect(reads).toBe(0);
  await button(page, "Fechar modal").click();
  await expect.poll(() => reads).toBe(1);
  await ready(page);
  await expect(page.getByText(/Atualização pendente/)).toHaveCount(0);
  expect(reads).toBe(1);
});

test("resume after a different user's entry and retroactive edit refreshes the detail and both periods", async ({ page }) => {
  await page.clock.install();
  const name = "Retomada " + randomUUID();
  const f = fixture();
  await page.goto(list(f.unitId, name));
  await ready(page);
  const id = await writeAs("treasurer", name);
  const row = page.getByRole("row").filter({ hasText: name });
  await page.clock.fastForward(30001);
  await focus(page);
  await expect(row).toHaveCount(1);
  await row.getByRole("button", { name: /^Detalhes / }).click();
  await expect(button(page, "Opções do lançamento")).toBeVisible();
  await writeAs("admin", name, id);
  await page.clock.fastForward(30001);
  await focus(page);
  await expect(page.getByRole("dialog")).toContainText("2,22");
  await page.getByLabel("Fechar modal").click();
  await expect(row).toHaveCount(0);
  await page.goto(list(f.unitId, name, "2026-09"));
  await expect(row).toContainText("2,22");
  await page.getByRole("combobox", { name: "Congregação", exact: true }).selectOption(f.headquartersId);
  await page.waitForURL(url => url.searchParams.get("unidade") === f.headquartersId);
  await expect(row).toHaveCount(0);
  await page.goBack();
  await expect(row).toContainText("2,22");
});

test("offline, reconnect and clustered resume events perform a single navigation read", async ({ page, context }) => {
  const name = "Rede " + randomUUID();
  await page.goto(list(fixture().unitId, name));
  await ready(page);
  let reads = 0;
  page.on("request", request => {
    const h = request.headers();
    if (h.rsc && !h["next-router-prefetch"] && request.method() === "GET") reads++;
  });
  await context.setOffline(true);
  await expect(page.getByText(/Sem conexão/)).toBeVisible();
  await writeAs("treasurer", name);
  await focus(page);
  await page.waitForTimeout(300);
  expect(reads).toBe(0);
  await context.setOffline(false);
  await focus(page);
  await expect(page.getByRole("row").filter({ hasText: name })).toHaveCount(1);
  await page.waitForTimeout(400);
  expect(reads).toBe(1);
});

for (const width of [320, 360, 390, 430, 768, 1440]) {
  test(`finance workspace and accessible form at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 880 });
    await page.goto(list(fixture().unitId, ""));
    const mobile = width <= 760;
    const create = button(page, mobile ? "Entrada" : "Nova entrada");
    await expect(create).toBeVisible();
    if (mobile) {
      await expect(page.getByRole("link", { name: "Contabilidade" })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Contas a pagar" })).toHaveCount(0);
    }
    await create.focus();
    await page.keyboard.press("Enter");
    const form = page.getByRole("dialog", { name: "Nova entrada" });
    if (mobile) {
      await expect(form.getByLabel("Valor (R$)", { exact: true })).toBeHidden();
      await expect(form.getByRole("button", { name: /Salvar/ })).toHaveCount(0);
    } else await expect(form.getByLabel("Valor (R$)", { exact: true })).toBeVisible();
    await expect(form.getByRole("combobox", { name: /Identificação/ })).toBeVisible();
    await expect(form.getByRole("button", { name: mobile ? "Continuar" : "Salvar e fechar", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  });
}

test("slow navigation exposes a fallback and an interrupted lookup preserves the query", async ({ page }) => {
  const f = fixture();
  await page.goto("/financeiro?unidade=" + f.unitId + "&mes=2026-10");
  const release = Promise.withResolvers<void>();
  let waiting = false;
  await page.route("**/financeiro/lancamentos?**", async route => {
    const headers = route.request().headers();
    if (headers.rsc && !headers["next-router-prefetch"] && route.request().method() === "GET") {
      waiting = true;
      await release.promise;
    }
    await route.continue();
  });
  try {
    await page.getByRole("link", { name: "Lançamentos", exact: true }).first().click();
    await expect.poll(() => waiting).toBe(true);
    await expect(page.getByRole("status", { name: "Carregando Lançamentos" }).first()).toBeVisible();
  } finally { release.resolve(); }
  await ready(page);
  await button(page, "Nova entrada").click();
  const dialog = page.getByRole("dialog");
  const input = dialog.getByRole("combobox", { name: "Nome para busca" });
  const lookup = dialog.getByRole("button", { name: "Buscar pessoa" });
  const respond = Promise.withResolvers<void>();
  await page.route(page.url(), async route => {
    await respond.promise;
    await route.abort("connectionfailed");
  }, { times: 1 });
  try {
    // Let the automatic search start the intercepted request. Waiting to click
    // the busy button here would also block the finally that releases it.
    await input.fill("Pessoa Financeiro Teste");
    await expect(lookup).toHaveAttribute("aria-busy", "true");
    await expect(lookup).toBeDisabled();
  } finally { respond.resolve(); }
  await expect(dialog.getByText("Não foi possível concluir a busca.")).toBeVisible();
  await expect(input).toHaveValue("Pessoa Financeiro Teste");
  await lookup.click();
  await expect(dialog.getByText(/Pessoa Financeiro Teste de Nome/i).first()).toBeVisible();
});
