import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";

test.use({ channel: "chromium", serviceWorkers: "block" });

test("statement shows the approved distribution without treating it as payment", async ({
  page,
}) => {
  test.skip(!process.env.E2E_FINANCE_FIXTURE, "Local fixture required");
  const f = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
  await page.goto(
    `/financeiro/demonstrativos?unidade=${f.headquartersId}&mes=2026-10`,
  );
  await page
    .getByRole("button", { name: /Gerar (demonstrativo|nova versão)/ })
    .click();
  await expect(page.getByTestId("statement-cathedral-total")).toHaveText(
    "R$ 5.286,00",
  );
  await expect(page.getByTestId("statement-pastor-net")).toHaveText(
    "R$ 4.725,00",
  );
  await expect(
    page.getByText("R$ 3.000,00", { exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByText("Restante da distribuição", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Total distribuído", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Como os valores foram calculados" })).toBeVisible();
  await expect(page.locator(".finance-statement-featured").first()).toHaveCSS("background-image", /linear-gradient/);
});

test.describe("statement PDF", () => {
  test("opens the current PDF and downloads the same version after it is superseded", async ({ page }) => {
    test.skip(!process.env.E2E_FINANCE_FIXTURE || !process.env.E2E_STORAGE_STATE, "Local fixture required");
    const f = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
    await page.goto(`/financeiro/demonstrativos?unidade=${f.headquartersId}&mes=2026-12`);
    const generate = page.getByRole("button", { name: /Gerar (demonstrativo|nova versão)/ });
    await generate.click();
    await expect(generate).toBeEnabled();
    const period = page.locator(".finance-statement-period:visible");
    await expect(period).toHaveText(/Competência 12\/2026 · Versão \d+/);
    const revision = (await period.innerText()).match(/Versão (\d+)/)![1];
    const popupEvent = page.waitForEvent("popup");
    const response = page.waitForResponse("**/api/finance/reports/pdf");
    await page.getByRole("button", { name: "Imprimir demonstrativo" }).click();
    const popup = await popupEvent;
    const current = await response;
    expect(current.status()).toBe(200);
    const { versionId } = current.request().postDataJSON();
    const open = page.getByRole("link", { name: "Abrir PDF", exact: true });
    await expect(open).toBeVisible();
    await expect(popup).toHaveURL((await open.getAttribute("href"))!);
    await popup.close();

    await generate.click();
    await expect(period).not.toHaveText(new RegExp(`Versão ${revision}$`));
    await expect(open).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Visualizar histórico" }).click();
    await page.locator(`a[href*="${versionId}"]`).click();
    await expect(page.getByText("Substituído", { exact: true })).toBeVisible();
    await page.evaluate(() => { window.open = () => null; });
    const history = page.waitForResponse("**/api/finance/reports/pdf");
    await page.getByRole("button", { name: "Imprimir esta versão" }).click();
    const archived = await history;
    expect(archived.status()).toBe(200);
    expect(archived.request().postDataJSON()).toEqual({
      type: "STATEMENT", congregationId: f.headquartersId, versionId,
    });
    const downloadEvent = page.waitForEvent("download");
    await page.getByRole("link", { name: "Baixar PDF" }).click();
    const download = await downloadEvent;
    expect(download.suggestedFilename()).toBe(`demonstrativo-2026-12-v${revision}.pdf`);
    const doc = await PDFDocument.load(readFileSync((await download.path())!));
    expect(doc.getTitle()).toContain(`Versão ${revision} ·`);
    const invalid = await page.request.post("/api/finance/reports/pdf", {
      data: { type: "STATEMENT", congregationId: f.unitId, versionId },
    });
    expect(invalid.status()).toBe(403);
  });
});
