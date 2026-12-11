import { expect, test } from "@playwright/test";
import { rm, writeFile } from "node:fs/promises";

test("o nome fica editável enquanto a permissão do catálogo é confirmada", async ({ page, baseURL }) => {
  const gate = process.env.E2E_MEMBER_ACCESS_GATE;
  test.skip(!gate || !baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname) ||
    !process.env.E2E_MEMBER_REPORT_FIXTURE || !process.env.E2E_STORAGE_STATE, "Requer uma sessão fictícia e o controle de acesso local.");
  if (!gate) return;

  await page.goto("/membros");
  const add = page.getByRole("link", { name: "Novo membro", exact: true });
  await expect(add).toBeVisible();
  await writeFile(gate, "", { flag: "wx" });
  const name = page.getByRole("textbox", { name: "Nome completo *", exact: true });
  try {
    await add.click();
    await expect(name).toBeEditable();
    await name.fill("Rascunho local");
    await page.getByRole("button", { name: /Etapa 4: Vínculo/ }).click();
    await expect(page.getByText("Carregando opções de vínculo…")).toBeVisible();
    await expect(page.locator("#congregation_id")).toHaveCount(0);
  } finally {
    await rm(gate, { force: true });
  }
  await expect(page.locator("#congregation_id")).toBeVisible();
  await page.getByRole("button", { name: /Etapa 1:/ }).click();
  await expect(name).toHaveValue("Rascunho local");
});

test("permite preencher o nome e navegar enquanto as opções de vínculo carregam", async ({ page, baseURL }) => {
  test.skip(!baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname) ||
    !process.env.E2E_MEMBER_REPORT_FIXTURE || !process.env.E2E_STORAGE_STATE, "Requer a igreja fictícia local.");

  // The list and form share their cache. Hold only the form action, including on cache hits.
  const gate = Promise.withResolvers<void>();
  await page.route("**/membros/novo", async route => {
    if (route.request().headers()["next-action"]) await gate.promise;
    await route.continue();
  });
  const name = page.getByRole("textbox", { name: "Nome completo *", exact: true });
  const bond = page.getByRole("button", { name: /Etapa 4: Vínculo/ });
  const personal = page.getByRole("button", { name: /Etapa 1:/ });
  try {
    await page.goto("/membros");
    await page.getByRole("link", { name: "Novo membro", exact: true }).click();
    await expect(name).toBeEditable();
    await name.fill("Pessoa de Teste");
    await bond.click();
    await expect(page.getByRole("status").filter({ hasText: /Carregando.*vínculo/i })).toBeVisible();
    await personal.click();
    await expect(name).toHaveValue("Pessoa de Teste");
    await bond.click();
  } finally {
    gate.resolve();
  }
  await page.locator("#congregation_id").selectOption({ label: "Congregação de Teste 1" });
  await page.locator("#main_role_id").selectOption({ label: "Diácono / Diaconisa" });
  await page.getByRole("button", { name: /Etapa 6:/ }).click();
  const review = page.locator("form").filter({ has: page.getByRole("heading", { name: "Vínculo e cargo" }) });
  for (const label of ["Pessoa de Teste", "Congregação de Teste 1", "Diácono / Diaconisa"]) {
    await expect(review.getByText(label, { exact: true })).toBeVisible();
  }
});
