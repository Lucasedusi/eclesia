import { test, expect } from "@playwright/test";
import { seedLegacyGroup } from "./finance-legacy-group";
import { readFileSync } from "node:fs";

// These tests pause Server Actions via page.route. A controlling service
// worker can handle the request first. The PWA suite runs with its own worker.
test.use({ serviceWorkers: "block" });

test("continuous entry preserves defaults, then supports correction and cancellation", async ({
  page,
}) => {
  test.skip(!process.env.E2E_FINANCE_FIXTURE, "Local fixture required");
  const f = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8")),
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
  const release = Promise.withResolvers<void>();
  let writes = 0;
  let extraReads = 0;
  const route = "**/financeiro/lancamentos?**";
  await page.route(route, async (requestRoute) => {
    const request = requestRoute.request();
    const headers = request.headers();
    if (request.method() === "POST" && headers["next-action"]) {
      writes++;
      await release.promise;
    }
    if (request.method() === "GET" && headers.rsc && !headers["next-router-prefetch"]) {
      extraReads++;
    }
    await requestRoute.continue();
  });
  try {
    await save.click();
    await expect.poll(() => writes).toBe(1);
    await expect(save).toHaveAttribute("aria-busy", "true");
    await expect(save).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "Salvar e fechar", exact: true })).toBeDisabled();
    await expect(dialog.getByRole("status")).toHaveCount(0);
    await dialog.locator("form").evaluate((form: HTMLFormElement) => form.requestSubmit());
  } finally {
    release.resolve();
  }
  await expect(dialog.getByRole("status")).toContainText("confirmado");
  await expect(dialog.getByRole("combobox", { name: "Nome para busca" })).toBeFocused();
  await expect(
    dialog.getByRole("combobox", { name: "Categoria", exact: true }),
  ).toHaveValue(f.offeringId);
  await expect(dialog.getByLabel("Valor (R$)", { exact: true })).toHaveValue(
    "",
  );
  page.on("dialog", (d) => d.accept());
  await page.getByLabel("Fechar modal").click();
  await expect(page.getByRole("row").filter({ hasText: name })).toHaveCount(1);
  await page.unroute(route);
  expect(writes).toBe(1);
  expect(extraReads).toBe(0);
  await page
    .getByRole("button", {
      name: `Detalhes Oferta de culto ${name}`,
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Opções do lançamento" }).click();
  await page.getByRole("button", { name: "Corrigir lançamento", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByLabel("Valor (R$)", { exact: true })
    .fill("100,00");
  await page
    .getByLabel("Justificativa da correção")
    .fill("Conferência do valor recebido");
  await page.getByRole("button", { name: "Salvar correção" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("cell", { name: "+ R$ 100,00" })).toBeVisible();
  await page
    .getByRole("button", {
      name: `Detalhes Oferta de culto ${name}`,
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Opções do lançamento" }).click();
  await page
    .getByRole("button", { name: "Cancelar lançamento", exact: true })
    .click();
  await page
    .getByLabel("Justificativa", { exact: true })
    .fill("Registro de teste duplicado");
  await page.getByRole("button", { name: "Confirmar cancelamento" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const cancelled = page.getByRole("row").filter({ hasText: name });
  await expect(cancelled.locator("s")).toContainText("100,00");
  await cancelled.getByRole("button", { name: /Detalhes/ }).click();
  const history = page.locator(".finance-transaction-history");
  await history.locator("summary").click();
  for (const action of ["Lançado", "Alterado", "Cancelado"]) {
    await expect(history.getByText(new RegExp(action + " por .+"))).toBeVisible();
  }
});

test("desktop abre o painel da linha enquanto os detalhes carregam", async ({ page }) => {
  test.skip(!process.env.E2E_FINANCE_FIXTURE, "Local fixture required");
  const { headquartersId } = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/financeiro/lancamentos?unidade=${headquartersId}&mes=2026-10`);
  const row = page.getByRole("row").filter({ hasText: "Oferta de missões" }).first();
  const amount = (await row.locator("td.money .positive").innerText()).replace(/^[+−-]\s*/, "");
  const dialog = page.getByRole("dialog", { name: "Detalhes do lançamento" });
  const hold = Promise.withResolvers<void>();
  let intercepted = false;
  await page.route("**/financeiro/lancamentos?**", async route => {
    const request = route.request();
    if (request.method() === "POST" && request.headers()["next-action"]) {
      intercepted = true;
      await hold.promise;
    }
    await route.continue();
  });
  try {
    await row.getByText("Oferta de missões", { exact: true }).click();
    await expect.poll(() => intercepted).toBe(true);
    await expect(dialog.getByRole("heading", { name: "Oferta de missões" })).toBeVisible();
    await expect(dialog.getByText(amount, { exact: true })).toBeVisible();
    await expect(dialog.getByRole("status", { name: "Carregando detalhes" })).toBeAttached();
    await expect.poll(async () => {
      const box = (await dialog.boundingBox())!;
      return box.x > 0 && Math.round(box.x + box.width) === 1440;
    }).toBe(true);
  } finally {
    hold.resolve();
  }
  await expect(dialog.getByRole("status")).toHaveCount(0);
  const movement = dialog.getByRole("heading", { name: "Movimentação" });
  const classification = dialog.getByRole("heading", { name: "Classificação", exact: true });
  expect((await movement.boundingBox())!.y).toBeCloseTo((await classification.boundingBox())!.y, 0);
  const correct = dialog.getByRole("button", { name: "Corrigir lançamento" });
  await expect(correct).toBeHidden();
  await expect(dialog.locator(".finance-detail-actions")).toHaveCount(0);
  const cancel = dialog.getByRole("button", { name: "Cancelar lançamento" });
  await expect(cancel).toBeHidden();
  await dialog.getByRole("button", { name: "Opções do lançamento" }).click();
  await expect(correct).toBeVisible();
  await expect(cancel).toBeVisible();
  await cancel.focus();
  await page.keyboard.press("Escape");
  await expect(cancel).toBeHidden();
  await expect(dialog).toBeVisible();
});

test("desktop abre a confirmação de cancelamento do atendimento pelo menu", async ({ page }) => {
  test.skip(!process.env.E2E_FINANCE_FIXTURE, "Local fixture required");
  const { unitId } = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
  const name = `Atendimento de teste ${Date.now()}`;
  await seedLegacyGroup(name, "2026-10-01");
  await page.goto(`/financeiro/lancamentos?unidade=${unitId}&mes=2026-10&search=${encodeURIComponent(name)}`);
  await page.getByRole("button", { name: `Detalhes Oferta de culto ${name}` }).click();
  const dialog = page.getByRole("dialog", { name: "Detalhes do lançamento" });
  await dialog.getByRole("button", { name: "Opções do lançamento" }).click();
  await expect(dialog.getByRole("button", { name: "Cancelar lançamento" })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancelar atendimento" }).click();
  await expect(page.getByRole("dialog", { name: "Cancelar todo o atendimento" })).toBeVisible();
});
