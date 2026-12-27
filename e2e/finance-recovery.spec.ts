import { printRoute, watchPrint } from "./finance-print-device";
import { test, expect, type Page } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import { readFileSync } from "node:fs";
import { seedLegacyGroup } from "./finance-legacy-group";

test.use({ serviceWorkers: "block", hasTouch: true });
test.beforeEach(() => {
  test.skip(process.env.E2E_BASE_URL !== "http://127.0.0.1:3268", "Disposable phase 3 only");
  expect(process.env.NEXT_PUBLIC_SUPABASE_URL).toBe("http://127.0.0.1:56321");
  expect(process.env.E2E_FINANCE_FIXTURE).toBe("tmp/finance-e2e-fixture.json");
});

function fixture() {
  return JSON.parse(readFileSync("tmp/finance-e2e-fixture.json", "utf8"));
}

async function openEntry(page: Page) {
  const f = fixture(),
    name = `Visitante ${Date.now()}`;
  await page.goto(`/financeiro/lancamentos?unidade=${f.unitId}&mes=2026-10&search=${encodeURIComponent(name)}`);
  await page.getByRole("button", { name: "Nova entrada", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Data", { exact: true }).fill("2026-10-04");
  await dialog
    .getByRole("combobox", { name: "Caixa ou conta", exact: true })
    .selectOption(f.boxes[f.unitId].cash);
  await dialog
    .getByRole("combobox", { name: /Identificação/ })
    .selectOption("UNREGISTERED");
  await dialog.getByLabel("Nome da pessoa", { exact: true }).fill(name);
  await dialog
    .getByRole("combobox", { name: "Categoria", exact: true })
    .selectOption(f.offeringId);
  await dialog.getByLabel("Valor (R$)", { exact: true }).fill("150,00");
  const save = dialog.getByRole("button", { name: "Salvar e continuar", exact: true });
  return { dialog, save, name, url: page.url() };
}

async function marker(page: Page) {
  return page.evaluate(() => Object.keys(localStorage).find(k => k.startsWith("finance:pending:")) ?? "");
}

async function effects(key: string, printCount = 0, expectedReceipt?: string) {
  const f = fixture();
  const state = JSON.parse(readFileSync("tmp/finance-admin-session.json", "utf8"));
  const client = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: { getAll: () => state.cookies, setAll: () => {} },
  });
  const { data, error } = await client.from("financial_operations").select("result")
    .eq("church_id", f.churchId).eq("created_by", f.sessions.admin)
    .eq("congregation_id", f.unitId).eq("operation_key", key.split(":").at(-1)!).is("deleted_at", null);
  expect(Boolean(error)).toBe(false);
  if (!data?.length) return [];
  expect(data.length).toBe(1);
  const { operationId, transactionIds, receiptId } = data[0].result;
  if (expectedReceipt) expect(receiptId).toBe(expectedReceipt);
  const [ledger, revisions, receipts] = await Promise.all([
    client.from("financial_ledger_entries").select("amount,reverses_entry_id")
      .eq("church_id", f.churchId).eq("congregation_id", f.unitId).eq("operation_id", operationId).is("deleted_at", null),
    client.from("financial_transaction_revisions").select("revision")
      .eq("church_id", f.churchId).eq("congregation_id", f.unitId).in("transaction_id", transactionIds).is("deleted_at", null),
    client.from("financial_receipts").select("receipt_status,print_count")
      .eq("church_id", f.churchId).eq("congregation_id", f.unitId).eq("id", receiptId).is("deleted_at", null),
  ]);
  expect(ledger.data).toEqual([{ amount: 150, reverses_entry_id: null }]);
  expect(revisions.data).toEqual([{ revision: 1 }]);
  expect(receipts.data).toEqual([{ receipt_status: "ISSUED", print_count: printCount }]);
  return [{ records: transactionIds.length, receipt: Boolean(receiptId) }];
}

for (const committed of [false, true]) {
  test("lost response " + (committed ? "after commit" : "before arrival") + " reuses the pending intention", async ({ page }) => {
    const { dialog, save } = await openEntry(page);
    let posts = 0;
    const keys: string[] = [];
    await page.route("**/financeiro/lancamentos?**", async route => {
      if (!route.request().headers()["next-action"]) return route.continue();
      posts++;
      keys.push(await marker(page));
      if (posts !== 1) return route.continue();
      if (committed) await route.fetch();
      await route.abort("connectionfailed");
    });
    await save.click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expect(dialog.getByRole("status")).toHaveCount(0);
    const key = await marker(page);
    expect(key).toMatch(/^finance:pending:[0-9a-f]{64}:[0-9a-f-]{36}$/);
    expect(await page.evaluate(k => localStorage.getItem(k), key)).toMatch(/^\d{13}$/);
    const confirmed = [{ records: 1, receipt: true }];
    expect(await effects(key)).toEqual(committed ? confirmed : []);
    await expect(save).toHaveCount(0);
    await expect(dialog.getByRole("button", {name: "Salvar e imprimir"})).toHaveCount(0);
    await dialog.getByRole("button", {name: "Verificar lançamento", exact: true}).click();
    await expect(dialog.getByRole("status")).toContainText("confirmado");
    expect(keys.length === 2 && keys.every(value => value === key)).toBe(true);
    expect(await effects(key)).toEqual(confirmed);
    expect(await marker(page)).toBe("");
  });
}

test("a committed entry survives reload and reopening, scoped to its original user", async ({ page, context, browser }) => {
  const { dialog, save, name, url } = await openEntry(page);
  await page.route(url, async route => {
    await route.fetch();
    await route.abort("connectionfailed");
  }, { times: 1 });
  await save.click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  const key = await marker(page);
  await page.reload();
  await expect(page.getByText(/O servidor confirmou a operação anterior/)).toBeVisible();
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto(url);
  await expect(reopened.getByText(/O servidor confirmou a operação anterior/)).toBeVisible();
  await expect(reopened.getByRole("row").filter({ hasText: name })).toHaveCount(1);
  const other = await browser.newContext({ storageState: "tmp/finance-treasurer-session.json", serviceWorkers: "block" });
  try {
    const tab = await other.newPage();
    await tab.addInitScript(k => localStorage.setItem(k, String(Date.now() + 60000)), key);
    await tab.goto(url);
    await expect(tab.getByRole("button", { name: "Nova entrada", exact: true })).toBeVisible();
    await expect(tab.getByText(/operação anterior|operação sem resposta/i)).toHaveCount(0);
  } finally { await other.close(); }
  await reopened.getByRole("button", { name: "Já conferi o histórico" }).click();
  expect(await marker(reopened)).toBe("");
  expect(await effects(key)).toEqual([{ records: 1, receipt: true }]);
});

test("unresolved operation requires explicit review before a different intention", async ({ page }) => {
  const { dialog, save, url } = await openEntry(page);
  await page.route(url, route => route.abort("connectionfailed"), { times: 1 });
  await save.click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  const key = await marker(page);
  await page.reload();
  await expect(page.getByText(/Há uma operação sem resposta/)).toBeVisible();
  const next = await openEntry(page);
  let asked = false;
  page.once("dialog", async prompt => {
    asked = prompt.message().includes("histórico");
    await prompt.dismiss();
  });
  await next.save.click();
  await expect(next.dialog.getByRole("alert")).toContainText("Confira a operação anterior");
  expect(asked).toBe(true);
  expect(await effects(key)).toEqual([]);
  expect(await marker(page) === key).toBe(true);
});

test("touch, double activation and Enter keep one write in flight", async ({ page }) => {
  const { save, dialog } = await openEntry(page);
  let writes = 0;
  let key = "";
  const release = Promise.withResolvers<void>();
  await page.route("**/financeiro/lancamentos?**", async route => {
    if (route.request().headers()["next-action"]) {
      writes++;
      key = await marker(page);
      await release.promise;
    }
    await route.continue();
  });
  try {
    await save.tap();
    await expect.poll(() => writes).toBe(1);
    await save.evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
    await page.keyboard.press("Enter");
    await dialog.locator("form").evaluate((form: HTMLFormElement) => form.requestSubmit());
    await expect(save).toBeDisabled();
    await expect(dialog.getByRole("status")).toHaveCount(0);
  } finally { release.resolve(); }
  await expect(dialog.getByRole("status")).toContainText("confirmado");
  expect(writes).toBe(1);
  expect(await effects(key)).toEqual([{ records: 1, receipt: true }]);
});

test("adjustment transport failure keeps the delta for retry", async ({ page }) => {
  const f = fixture();
  await page.goto(`/financeiro/caixas?unidade=${f.unitId}&mes=2026-10`);
  await page.getByRole("button", { name: "Ajustar saldo" }).first().click();
  const modal = page.getByRole("dialog");
  await modal.locator("input[name=amount]").fill("0,01");
  await modal.getByLabel("Justificativa").fill("Teste sintético");
  await page.route(page.url(), route => route.abort("connectionfailed"), { times: 1 });
  await modal.getByRole("button", { name: "Registrar ajuste" }).click();
  await expect(modal.getByRole("alert")).toContainText("Não foi possível confirmar o ajuste");
  await expect(modal.locator("input[name=amount]")).toBeDisabled();
  await modal.getByRole("button", { name: "Registrar ajuste" }).click();
  await expect(modal).toHaveCount(0);
  expect(await marker(page)).toBe("");
});

test("printer failure after confirmation is retryable and cannot post the entry again", async ({ page }) => {
  const f = fixture();
  const receipt = await seedLegacyGroup("Impressora fictícia", "2026-10-20");
  await watchPrint(page, "desktop", "failPrint");
  await page.goto(`/financeiro/comprovantes/${receipt}?unidade=${f.unitId}&mes=2026-10`);
  const button = page.getByRole("button", { name: "Imprimir comprovante" });
  let prints = 0;
  page.on("request", request => { if (request.url().endsWith(printRoute)) prints++; });
  await button.evaluate((element: HTMLButtonElement) => { element.click(); element.click(); });
  await expect(page.getByRole("alert").filter({ hasText: "Não foi possível abrir a impressão" })).toBeVisible();
  expect(prints).toBe(1);
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-prints", "2");
  await expect(button).toBeEnabled();
  expect(prints).toBe(2);
  await page.reload();
  await expect(button).toBeVisible();
});

for (const platform of ["android", "iphone"] as const) {
  test(`${platform} print after response loss reuses the original confirmed entry`, async ({ page, context }) => {
    const f = fixture();
    await page.setViewportSize({ width: 390, height: 844 });
    await watchPrint(page, platform, "expired");
    const printIds: string[] = [];
    page.on("request", r => { if (r.url().endsWith(printRoute)) printIds.push(r.postDataJSON().receiptId); });
    await page.goto(`/financeiro/lancamentos?unidade=${f.unitId}&mes=2026-10`);
    await page.getByRole("button", { name: "Entrada", exact: true }).tap();
    const dialog = page.getByRole("dialog");
    const button = (name: string) => dialog.getByRole("button", { name, exact: true });
    await dialog.getByRole("combobox", { name: /Identificação/ }).selectOption("COLLECTIVE");
    await button("Continuar").tap();
    await dialog.getByLabel("Caixa ou conta", { exact: true }).selectOption(f.boxes[f.unitId].cash);
    await button("Continuar").tap();
    await dialog.getByLabel("Categoria", { exact: true }).selectOption(f.offeringId);
    await dialog.getByLabel("Valor (R$)").fill("150,00");
    await button("Conferir").tap();
    const attempts: string[] = [];
    await page.route(page.url(), async route => {
      if (!route.request().headers()["next-action"]) return route.continue();
      attempts.push(await marker(page));
      if (attempts.length > 1) return route.continue();
      await route.fetch();
      await route.abort("connectionfailed");
    });
    await button("Salvar e imprimir").tap();
    await expect(button("Verificar lançamento")).toBeVisible();
    expect(context.pages()).toHaveLength(1);
    expect(printIds).toEqual([]);
    await expect(dialog.getByText("Lançamento confirmado.")).toHaveCount(0);
    const key = await marker(page);
    expect(await effects(key)).toEqual([{ records: 1, receipt: true }]);
    await button("Verificar lançamento").tap();
    await button("Escolher aplicativo").tap();
    await expect(page.locator("html")).toHaveAttribute("data-shares", "1");
    await expect(page.locator("html")).toHaveAttribute("data-shared", platform === "iphone"
      ? "files|1|comprovante.escpos|application/octet-stream|1b40" : "files|1|comprovante.pdf|application/pdf|%PDF-");
    await expect(dialog.getByText("Lançamento confirmado.")).toBeVisible();
    expect(attempts.length === 2 && attempts.every(value => value === key)).toBe(true);
    expect(printIds).toHaveLength(1);
    expect(await effects(key, 1, printIds[0])).toEqual([{ records: 1, receipt: true }]);
    await button("Imprimir").tap();
    await button("Escolher aplicativo").tap();
    await expect(page.locator("html")).toHaveAttribute("data-shares", "2");
    expect(printIds).toEqual([printIds[0], printIds[0]]);
    expect(await effects(key, 2, printIds[0])).toEqual([{ records: 1, receipt: true }]);
    expect(await marker(page)).toBe("");
  });
}
