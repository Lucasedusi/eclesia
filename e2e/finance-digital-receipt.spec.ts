import { watchPrint } from "./finance-print-device";
import { seedLegacyGroup } from "./finance-legacy-group";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PDFDocument } from "pdf-lib";

// Ensure the simulated WhatsApp destination and failed request are intercepted.
test.use({ serviceWorkers: "block" });

test.beforeEach(() => {
  test.skip(!process.env.E2E_STORAGE_STATE || !process.env.E2E_FINANCE_FIXTURE, "Requires local financial fixture");
});

async function createEntry(page: Page) {
  const f = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
  const name = `Pessoa Comprovante Digital ${randomUUID()}`;
  await page.goto(`/financeiro/lancamentos?unidade=${f.unitId}&mes=2026-11&search=${encodeURIComponent(name)}`);
  await page.getByRole("button", { name: "Nova entrada", exact: true }).click();
  const form = page.getByRole("dialog");
  await expect(form.getByRole("button", { name: "Comprovante digital", exact: true })).toHaveCount(0);
  await form.getByLabel("Data", { exact: true }).fill("2026-11-02");
  await form.getByRole("combobox", { name: "Caixa ou conta", exact: true }).selectOption(f.boxes[f.unitId].cash);
  await form.getByRole("combobox", { name: /Identificação/ }).selectOption("UNREGISTERED");
  await form.getByLabel("Nome da pessoa", { exact: true }).fill(name);
  await form.getByRole("combobox", { name: "Categoria", exact: true }).selectOption(f.offeringId);
  await form.getByLabel("Valor (R$)", { exact: true }).fill("150,00");
  await expect(form.getByRole("button", { name: /imprimir/i })).toBeVisible();
  await form.getByRole("button", { name: "Salvar e fechar", exact: true }).click();
  await expect(form).toHaveCount(0);
  return name;
}

async function details(page: Page, name: string, mobile = false) {
  if (mobile) await page.getByRole("list", { name: "Lançamentos em cartões" }).getByRole("button").filter({ hasText: name }).click();
  else await page.getByRole("button", { name: `Detalhes Oferta de culto ${name}`, exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Detalhes do lançamento" })).toBeVisible();
}

for (const platform of ["desktop", "iphone"] as const) {
  test(`${platform} receipt cards keep both labels and icons readable on narrow screens`, async ({ page }) => {
    await watchPrint(page, platform);
    const name = await createEntry(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await details(page, name, true);
    const print = page.getByRole("button", { name: "Imprimir comprovante", exact: true });
    const digital = page.getByRole("button", { name: "Comprovante digital", exact: true });
    for (const width of [320, 360, 390, 430, 760, 761]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(print).toHaveCSS("flex-direction", width <= 760 ? "column" : "row");
      if (width > 760) continue;
      await expect(digital).toHaveCSS("flex-direction", "column");
      const a = (await print.boundingBox())!, b = (await digital.boundingBox())!;
      expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(1);
      expect(Math.abs(a.width - b.width)).toBeLessThanOrEqual(1);
      expect(Math.abs(a.height - b.height)).toBeLessThanOrEqual(1);
      expect(a.height).toBeGreaterThanOrEqual(44);
      expect(a.x + a.width).toBeLessThan(b.x);
      for (const control of [print, digital]) {
        expect(await control.evaluate(el => {
          const icon = el.querySelector("svg")!.getBoundingClientRect();
          const text = document.createRange();
          text.selectNodeContents(el.lastChild!);
          return icon.bottom < text.getBoundingClientRect().top && el.scrollWidth <= el.clientWidth;
        })).toBe(true);
      }
    }
    await page.setViewportSize({ width: 320, height: 800 });
    await page.addStyleTag({ content: ".finance-transaction-details .finance-secondary-link { font-size: 19px !important }" });
    await print.focus();
    await page.keyboard.press("Tab");
    await expect(digital).toBeFocused();
    for (const control of [print, digital])
      expect(await control.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
    if (platform === "iphone") {
      await print.click();
      await expect(page.locator("html")).toHaveAttribute("data-shared", "files|1|comprovante.escpos|application/octet-stream|1b40");
      await digital.click();
      await expect(page.getByLabel("Telefone do destinatário")).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("data-shares", "1");
    }
  });
}

for (const mobile of [false, true]) {
  test(`manual WhatsApp link and anonymous receipt work on ${mobile ? "mobile" : "desktop"}`, async ({ page, context, browser }) => {
    const name = await createEntry(page);
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    await details(page, name, mobile);
    await expect(page.getByRole("button", { name: "Imprimir comprovante", exact: true })).toBeVisible();
    const print = page.getByRole("button", { name: "Imprimir comprovante", exact: true });
    const digital = page.getByRole("button", { name: "Comprovante digital", exact: true });
    for (const property of ["height", "padding", "border", "border-radius", "color", "background-color", "gap", "font-size", "font-weight", "line-height", "letter-spacing"]) {
      await expect(digital).toHaveCSS(property, await print.evaluate((el, key) => getComputedStyle(el).getPropertyValue(key), property));
    }
    await page.getByRole("button", { name: "Comprovante digital", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Comprovante digital", exact: true });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Telefone do destinatário").fill("123");
    await dialog.getByRole("button", { name: "Abrir WhatsApp", exact: true }).click();
    await expect(dialog.getByRole("alert")).toContainText("telefone válido");
    const phone = dialog.getByLabel("Telefone do destinatário");
    await phone.fill("");
    await phone.pressSequentially("62999991234");
    await expect(phone).toHaveValue("(62) 99999-1234");
    await phone.press("Backspace");
    await expect(phone).toHaveValue("(62) 9999-9123");
    await phone.pressSequentially("4");
    await expect(phone).toHaveValue("(62) 99999-1234");
    const url = (await dialog.getByRole("link", { name: "Visualizar comprovante" }).getAttribute("href"))!;
    await page.screenshot({ path: test.info().outputPath("dialog.png") });
    await context.route("https://wa.me/**", (route) => route.fulfill({ body: "WhatsApp simulado: nenhum envio real." }));
    const popupEvent = context.waitForEvent("page");
    await dialog.getByRole("button", { name: "Abrir WhatsApp", exact: true }).click();
    const popup = await popupEvent;
    await popup.waitForLoadState();
    expect(new URL(popup.url()).pathname).toBe("/5562999991234");
    expect(new URL(popup.url()).searchParams.get("text")).toContain(url);
    await popup.close();
    await expect(dialog).toBeVisible();
    // Returning from WhatsApp must preserve the editor even if another tab
    // announces a write before the operator closes it.
    await page.evaluate(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "eclesia:finance:invalidate", newValue: "refresh" }));
      window.dispatchEvent(new Event("focus"));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.waitForTimeout(300);
    await expect(phone).toHaveValue("(62) 99999-1234");
    await expect(dialog.getByRole("link", { name: "Visualizar comprovante" })).toHaveAttribute("href", url);
    const anon = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 } });
    const recipient = await anon.newPage();
    const response = await recipient.goto(url);
    expect(response?.status()).toBe(200);
    expect(response?.headers()["cache-control"]).toContain("no-store");
    expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
    await expect(recipient.getByRole("heading", { name: "Comprovante de contribuição" })).toBeVisible();
    await expect(recipient.getByText(name, { exact: true })).toBeVisible();
    await expect(recipient.locator(".total")).toContainText("150,00");
    expect(await recipient.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    await recipient.screenshot({ path: test.info().outputPath("receipt.png"), fullPage: true });
    const pdf = await anon.request.get(`${url}/pdf`);
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()["content-type"]).toBe("application/pdf");
    expect((await pdf.body()).subarray(0, 4).toString()).toBe("%PDF");
    expect((await PDFDocument.load(await pdf.body())).getPageCount()).toBe(1);
    writeFileSync(test.info().outputPath("receipt.pdf"), await pdf.body());
    await anon.close();
    await dialog.getByRole("button", { name: "Voltar aos detalhes" }).click();
    await expect(page.getByRole("dialog", { name: "Detalhes do lançamento" })).toBeVisible();
  });
}

test("correction and cancellation invalidate previously shared links", async ({ page, playwright }) => {
  await watchPrint(page);
  const name = await createEntry(page);
  await details(page, name);
  await page.getByRole("button", { name: "Comprovante digital", exact: true }).click();
  const oldUrl = (await page.getByRole("link", { name: "Visualizar comprovante" }).getAttribute("href"))!;
  await page.getByRole("button", { name: "Voltar aos detalhes" }).click();
  await page.getByRole("button", { name: "Opções do lançamento" }).click();
  await page.getByRole("button", { name: "Corrigir lançamento", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Valor (R$)", { exact: true }).fill("125,00");
  await page.getByLabel("Justificativa da correção").fill("Conferência fictícia de teste");
  await page.getByRole("button", { name: "Salvar correção" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const anon = await playwright.request.newContext();
  expect((await anon.get(oldUrl)).status()).toBe(404);
  expect((await anon.get(`${oldUrl}/pdf`)).status()).toBe(404);
  await details(page, name);
  await page.getByRole("button", { name: /Imprimir comprovante.*Substituído/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-historical", "SUBSTITUÍDO");
  await expect(page.getByRole("button", { name: "Comprovante digital", exact: true })).toHaveCount(1);
  await page.getByRole("button", { name: "Comprovante digital", exact: true }).click();
  const newUrl = (await page.getByRole("link", { name: "Visualizar comprovante" }).getAttribute("href"))!;
  expect((await anon.get(newUrl)).status()).toBe(200);
  await page.getByRole("button", { name: "Voltar aos detalhes" }).click();
  await page.getByRole("button", { name: "Opções do lançamento" }).click();
  await page.getByRole("button", { name: "Cancelar lançamento", exact: true }).click();
  await page.getByLabel("Justificativa", { exact: true }).fill("Cancelamento fictício de teste");
  await page.getByRole("button", { name: "Confirmar cancelamento" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const unavailable = await anon.get(newUrl);
  expect(unavailable.status()).toBe(404);
  expect(await unavailable.text()).not.toContain(name);
  await details(page, name);
  await expect(page.getByRole("button", { name: "Comprovante digital", exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 360, height: 844 });
  const cancelled = page.getByRole("button", { name: /Imprimir comprovante.*Cancelado/ });
  await expect(cancelled).toHaveCSS("flex-direction", "column");
  expect(await cancelled.evaluate(el =>
    Math.abs(el.getBoundingClientRect().width - el.parentElement!.getBoundingClientRect().width),
  )).toBeLessThanOrEqual(1);
  await cancelled.click();
  await expect(page.locator("html")).toHaveAttribute("data-historical", "CANCELADO");
  await anon.dispose();
});

test("grouped attendance keeps all contributions in the shared document", async ({ page, playwright }) => {
  const f = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
  const name = `Atendimento Digital ${Date.now()}`;
  await seedLegacyGroup(name, "2026-11-02");
  await page.goto(`/financeiro/lancamentos?unidade=${f.unitId}&mes=2026-11&search=${encodeURIComponent(name)}`);
  await details(page, name);
  await page.getByRole("button", { name: "Comprovante digital", exact: true }).click();
  await expect(page.getByText("Reúne todas as contribuições deste atendimento.")).toBeVisible();
  const url = (await page.getByRole("link", { name: "Visualizar comprovante" }).getAttribute("href"))!;
  const anon = await playwright.request.newContext();
  const response = await anon.get(url);
  const html = await response.text();
  expect(response.status()).toBe(200);
  expect(html).toContain("250,00");
  expect(html).toContain("Oferta de culto");
  expect(html).toContain("Oferta de missões");
  await anon.dispose();
});

test("network failure keeps details usable and allows retry", async ({ page }) => {
  const name = await createEntry(page);
  await details(page, name);
  await page.route("**/financeiro/lancamentos**", (route) => route.request().method() === "POST" ? route.abort() : route.continue());
  await page.getByRole("button", { name: "Comprovante digital", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Detalhes do lançamento" }).getByRole("alert")).toContainText("Não foi possível");
  await page.unroute("**/financeiro/lancamentos**");
  await page.getByRole("button", { name: "Comprovante digital", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Comprovante digital", exact: true })).toBeVisible();
});
