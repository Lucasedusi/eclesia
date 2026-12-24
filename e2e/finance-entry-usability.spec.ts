import { printRoute, watchPrint } from "./finance-print-device";
import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

test.use({ serviceWorkers: "block" });
test.beforeEach(() => {
  test.skip(!process.env.E2E_FINANCE_FIXTURE || !process.env.E2E_STORAGE_STATE ||
    !/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.E2E_BASE_URL ?? ""), "Isolated finance fixture required");
});

async function openEntry(page: Page, width = 1440, expense = false) {
  const f = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
  await page.setViewportSize({ width, height: 840 });
  await page.goto(`/financeiro/lancamentos?unidade=${f.unitId}&mes=2026-12`);
  const trigger = page.getByRole("button", {
    name: expense ? (width <= 760 ? "Saída" : "Nova saída") : (width <= 760 ? "Entrada" : "Nova entrada"), exact: true,
  });
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  return { dialog, trigger, f };
}

test("search by keyboard requires a deliberate choice, restores focus and keeps the account", async ({ page }) => {
  const { dialog, f } = await openEntry(page);
  const name = dialog.getByLabel("Nome para busca", { exact: true });
  await expect(name).toBeFocused();
  const box = dialog.getByLabel("Caixa ou conta", { exact: true });
  const filter = dialog.getByLabel("Congregação do membro");
  await expect(filter).toBeVisible();
  await filter.selectOption(f.headquartersId);
  await name.fill("Teste Financeiro");
  const result = dialog.getByRole("option", { name: /Pessoa Financeiro Teste/ });
  await expect(result).toBeVisible();
  await name.press("Escape");
  await expect(result).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await name.press("Enter");
  await expect(result).toBeVisible();
  await name.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(box).toBeFocused();
  const date = dialog.getByLabel("Data", { exact: true });
  await date.fill("2026-12-06");
  await expect(date).toHaveValue("06/12/2026");
  await box.selectOption(f.boxes[f.unitId].cash);
  await expect(dialog.locator(".finance-entry-review")).toContainText("Pessoa Financeiro Teste");
  await dialog.getByRole("button", { name: "Trocar pessoa" }).click();
  await expect(name).toBeFocused();
  await expect(box).toHaveValue(f.boxes[f.unitId].cash);
});

for (const width of [320, 393, 430, 1440]) {
  test(`confirmed receipt is reusable at ${width}px`, async ({ page }) => {
    await watchPrint(page);
    await page.route("**" + printRoute, route => route.fulfill({ status: 503 }), { times: 1 });
    const { dialog, f, trigger } = await openEntry(page, width, true);
    const box = dialog.getByLabel("Caixa ou conta", { exact: true });
    if (width > 760) await expect(box).toBeFocused();
    else await dialog.getByRole("button", { name: "Continuar", exact: true }).click();
    await box.selectOption(f.boxes[f.unitId].cash);
    await dialog.getByLabel("Data", { exact: true }).fill("2026-12-04");
    if (width <= 760) await dialog.getByRole("button", { name: "Continuar", exact: true }).click();
    await dialog.getByLabel("Categoria", { exact: true }).selectOption(f.expenseId);
    await dialog.getByLabel("Valor (R$)").fill("456");
    const print = dialog.getByRole("button", { name: "Salvar e imprimir" });
    if (width <= 760) {
      await expect(print).toHaveCount(0);
      await dialog.getByRole("button", { name: "Conferir", exact: true }).click();
    }
    await print.click();
    await expect(dialog.getByText(/O lançamento continua confirmado/)).toBeVisible();
    await dialog.getByRole("button", { name: "Tentar novamente" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-prints", "1");
    if (width > 760) {
      await expect(dialog.getByRole("link", { name: "Ver comprovante" })).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Imprimir novamente" })).toBeEnabled();
      await expect(dialog.getByLabel("Valor (R$)")).toHaveValue("");
      await dialog.getByRole("button", { name: "Fechar modal" }).click();
    } else {
      await expect(dialog.getByRole("link", { name: "Ver comprovante" })).toHaveCount(0);
      const reprint = dialog.getByRole("button", { name: "Imprimir", exact: true });
      const share = dialog.getByRole("button", { name: "Compartilhar", exact: true });
      await expect(reprint.locator("svg")).toBeVisible();
      await expect(share.locator("svg")).toBeVisible();
      const first = (await reprint.boundingBox())!;
      const second = (await share.boundingBox())!;
      expect(first.height).toBeGreaterThanOrEqual(44);
      expect(second.height).toBe(first.height);
      expect(second.y).toBe(first.y);
      expect(first.x + first.width).toBeLessThan(second.x);
      expect(second.x + second.width).toBeLessThanOrEqual(width - 16);
      let requests = 0;
      page.on("request", request => { if (request.headers()["next-action"]) requests++; });
      const copy = dialog.getByRole("button", { name: "Copiar link" });
      await share.click();
      await expect(copy).toBeVisible();
      await share.click();
      await expect(copy).toBeHidden();
      await share.click();
      await expect(copy).toBeVisible();
      expect(requests).toBe(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await dialog.getByRole("button", { name: "Fechar modal" }).click();
      await expect(page.getByText("Lançamento confirmado.")).toHaveCount(0);
    }
    await expect(trigger).toBeFocused();
  });
}
for (const width of [393, 1366]) {
  test(`treasurer cannot find the member assigned to headquarters at ${width}px`, async ({ browser }) => {
    const context = await browser.newContext({ storageState: "tmp/finance-treasurer-session.json", serviceWorkers: "block" });
    try {
      const page = await context.newPage();
      const { dialog } = await openEntry(page, width);
      await expect(dialog.getByLabel("Congregação do membro")).toHaveCount(0);
      const name = dialog.getByLabel("Nome para busca", { exact: true });
      await name.fill("Pessoa Financeiro Teste");
      await expect(dialog.getByText(/Nenhuma pessoa encontrada/)).toBeVisible();
      await expect(dialog.locator("[data-member-option]")).toHaveCount(0);
      await dialog.getByLabel("Buscar por").selectOption("MEMBER_CODE");
      await dialog.getByLabel("Matrícula", { exact: true }).fill("FIN001");
      await dialog.getByRole("button", { name: "Buscar pessoa" }).click();
      await expect(dialog.getByText(/Nenhuma pessoa encontrada/)).toBeVisible();
    } finally { await context.close(); }
  });
}

test("at 320px the first search result clears the fixed action bar", async ({ page }) => {
  const { dialog } = await openEntry(page, 320);
  await page.setViewportSize({ width: 320, height: 655 });
  const name = dialog.getByLabel("Nome para busca", { exact: true });
  await expect(name).not.toBeFocused();
  await name.fill("Pessoa Financeiro");
  const option = dialog.locator("[data-member-option]").first();
  await expect(option).toBeVisible();
  const next = dialog.getByRole("button", { name: "Continuar", exact: true });
  await expect(next).toBeVisible();
  await expect.poll(async () => {
    const result = (await option.boundingBox())!;
    return result.y + result.height <= (await next.boundingBox())!.y;
  }).toBe(true);
});

test("automatic print and reprint use the same confirmed receipt, ignoring paper preference", async ({ page, context }) => {
  await watchPrint(page);
  const ids: string[] = [];
  page.on("request", request => {
    if (request.url().endsWith(printRoute)) ids.push(request.postDataJSON().receiptId);
  });
  const { dialog, f } = await openEntry(page, 1440, true);
  await dialog.getByLabel("Caixa ou conta", { exact: true }).selectOption(f.boxes[f.unitId].cash);
  await dialog.getByLabel("Categoria", { exact: true }).selectOption(f.expenseId);
  await dialog.getByLabel("Data", { exact: true }).fill("2026-12-04");
  await dialog.getByLabel("Valor (R$)").fill("111");
  let writes = 0;
  page.on("request", request => {
    if (request.method() === "POST" && request.headers()["next-action"]) writes++;
  });
  const origin = page.url();
  await dialog.getByRole("button", { name: "Salvar e imprimir" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-prints", "1");
  const receipt = await dialog.getByRole("link", { name: "Ver comprovante" }).getAttribute("href");
  expect(receipt).toContain("/comprovantes/" + ids[0]);
  await dialog.getByRole("button", { name: "Imprimir novamente" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-prints", "2");
  expect(ids).toEqual([ids[0], ids[0]]);
  expect(page.url()).toBe(origin);
  expect(context.pages()).toHaveLength(1);
  expect(writes).toBe(1);
});
