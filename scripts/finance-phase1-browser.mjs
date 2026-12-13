// Single-user baseline. No uploads, external services or concurrent requests by a load driver.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright";

export async function measure(env, f) {
  const base = env.E2E_BASE_URL;
  assert.ok(["http://127.0.0.1:3266", "http://127.0.0.1:3267"].includes(base));
  const browser = await chromium.launch();
  const results = {};
  let phase = "initialization";
  let blocked = 0;
  try {
    const context = await browser.newContext({
      baseURL: base,
      storageState: env.E2E_STORAGE_STATE,
      viewport: { width: 1440, height: 900 },
      locale: "pt-BR",
      timezoneId: "America/Sao_Paulo",
      serviceWorkers: "block",
    });
    await context.route("**/*", route => {
      const url = new URL(route.request().url());
      if ([base, env.NEXT_PUBLIC_SUPABASE_URL].includes(url.origin)) return route.continue();
      blocked++;
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const waitForScreen = label => page.waitForFunction(title =>
      Array.from(document.querySelectorAll("main h1, main h2"))
        .some(h => h.textContent.trim() === title && h.getClientRects().length) &&
      (title !== "Lançamentos" || document.querySelector("main tbody")?.innerText.includes("Oferta de culto")),
    label);
    const unit = `?unidade=${f.headquartersId}&mes=2026-11`;
    const screens = [
      ["transactions", "/financeiro/lancamentos" + unit, "Lançamentos"],
      ["overview", "/financeiro" + unit, "Visão geral"],
      ["cashboxes", "/financeiro/caixas" + unit, "Caixas e contas"],
      ["daily", "/financeiro/fluxo-de-caixa?date=2026-11-02", "Movimentações do dia"],
      ["imports", "/financeiro/lancamentos/importacoes" + unit, "Importar extrato bancário"],
      ["reports", "/financeiro/relatorios" + unit, "Relatórios"],
    ];
    async function timed(name, work) {
      phase = name;
      const start = performance.now();
      const browserTime = await work();
      (results[name] ??= []).push(Math.round(browserTime ?? (performance.now() - start)));
    }
    for (let round = 0; round < 6; round++) {
      for (const [name, path, heading] of screens) {
        await timed(name, async () => {
          const response = await page.goto(path, { waitUntil: "domcontentloaded" });
          assert.equal(response.status(), 200);
          // Sample at animation frames instead of using the locator retry interval as a timer.
          await waitForScreen(heading);
          return await page.evaluate(() => performance.now());
        });
      }
      for (const [key, label] of [["menuOverview", "Visão geral"], ["menuTransactions", "Lançamentos"]]) {
        await timed(key, async () => {
          await page.getByRole("link", { name: label, exact: true }).click();
          await waitForScreen(label);
          const url = new URL(page.url());
          assert.ok(url.searchParams.get("unidade") === f.headquartersId && url.searchParams.get("mes") === "2026-11");
        });
      }
      await timed("pdfAnalytic", async () => {
        const result = await context.request.post("/api/finance/reports/pdf", {
          data: { type: "ANALYTIC", month: "2026-11", congregationId: f.headquartersId },
        });
        assert.equal(result.status(), 200);
        assert.equal((await result.body()).subarray(0, 5).toString(), "%PDF-");
        await result.dispose();
      });
    }
    const run = randomUUID().slice(0, 8);
    for (let i = 0; i < 6; i++) {
      phase = "entry page";
      const name = `Teste individual ${run} ${i}`;
      await page.goto(`/financeiro/lancamentos?unidade=${f.unitId}&mes=2026-11&search=${encodeURIComponent(name)}`);
      const dialog = page.getByRole("dialog");
      await timed("form", async () => {
        await page.getByRole("button", { name: "Nova entrada", exact: true }).click();
        await page.waitForFunction(() => document.querySelector('[role="dialog"] input')?.getClientRects().length);
      });
      await dialog.getByLabel("Data", { exact: true }).fill("2026-11-12");
      await dialog.getByRole("combobox", { name: "Caixa ou conta", exact: true }).selectOption(f.boxes[f.unitId].cash);
      await dialog.getByRole("combobox", { name: /Identificação/ }).selectOption("UNREGISTERED");
      await dialog.getByLabel("Nome da pessoa", { exact: true }).fill(name);
      await dialog.getByRole("combobox", { name: "Categoria", exact: true }).selectOption(f.offeringId);
      await dialog.getByLabel("Valor (R$)", { exact: true }).fill("10,01");
      await timed("confirmation", async () => {
        await dialog.getByRole("button", { name: "Salvar e continuar", exact: true }).click();
        await page.waitForFunction(() => document.querySelector('[role="dialog"] [role="status"]')
          ?.innerText.includes("Lançamento confirmado"));
      });
      page.once("dialog", d => d.accept());
      await page.getByLabel("Fechar modal").click();
      await page.getByRole("row").filter({ hasText: name }).waitFor();
    }
    assert.equal(blocked, 0);
    return { chromium: browser.version(), measuredAt: new Date().toISOString(), blocked, results };
  } catch (error) {
    // A Playwright error can include a full URL and rendered content.
    throw new Error(`Local measurement failed at ${phase} (${error.name})`);
  } finally {
    await browser.close();
  }
}
