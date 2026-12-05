import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("mostra a identificação no Desktop enquanto a consulta da ficha está pendente", async ({ page }) => {
  test.skip(!process.env.E2E_MEMBER_REPORT_FIXTURE || !process.env.E2E_STORAGE_STATE, "Requer os membros fictícios locais.");
  await page.goto("/membros");
  const eye = page.getByRole("row").filter({ hasText: "Ana de Teste" }).getByRole("button", { name: "Ver ficha", exact: true });
  await expect(eye).toBeVisible();
  const gate = Promise.withResolvers<void>();
  await page.route("**/membros", async route => {
    if (route.request().headers()["next-action"]) await gate.promise;
    await route.continue();
  });
  const dialog = page.getByRole("dialog", { name: "Ficha do membro", exact: true });
  try {
    await eye.click();
    await expect(dialog.getByLabel("Carregando ficha do membro")).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "Ana de Teste" })).toBeVisible();
    await expect(dialog.getByText(/Congregação de Teste 1/)).toBeVisible();
  } finally {
    gate.resolve();
  }
  await expect(dialog.getByLabel("Carregando ficha do membro")).toBeHidden();
});

test("confirma cadastro e edição na lista uma única vez após salvar", async ({ page, baseURL }) => {
  test.skip(process.env.E2E_MEMBER_SAVE_FIXTURE !== "1" || !process.env.E2E_STORAGE_STATE ||
    !baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname), "Requer uma igreja fictícia local exclusiva para gravação.");
  const name = `Aaa Teste ${randomUUID()}`;
  await page.goto("/membros");
  await page.getByRole("link", { name: "Novo membro", exact: true }).click();
  await page.locator("#full_name").fill(name);
  await page.getByRole("button", { name: /Etapa 4: Vínculo/ }).click();
  await page.locator("#congregation_id").selectOption({ label: "Congregação de Teste 1" });
  await page.getByRole("button", { name: /Etapa 6: Observações/ }).click();
  await page.getByRole("button", { name: "Salvar cadastro" }).click();
  await expect(page).toHaveURL(/\/membros$/);
  await expect(page.getByRole("status").filter({ hasText: "Membro cadastrado" })).toBeVisible();
  await expect(page.getByRole("link", { name: `Editar ${name}`, exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: `Editar ${name}`, exact: true })).toBeVisible();
  await expect(page.getByText("Membro cadastrado", { exact: true })).toHaveCount(0);

  await page.getByRole("link", { name: `Editar ${name}`, exact: true }).click();
  await page.locator("#full_name").fill(`${name} editado`);
  await page.getByRole("button", { name: /Etapa 6: Observações/ }).click();
  await page.getByRole("button", { name: "Salvar cadastro" }).click();
  await expect(page).toHaveURL(/\/membros$/);
  await expect(page.getByRole("status").filter({ hasText: "Cadastro atualizado" })).toBeVisible();
  await page.getByRole("link", { name: `Editar ${name} editado`, exact: true }).click();
  await expect(page.locator("#full_name")).toHaveValue(`${name} editado`);
  await page.locator("#full_name").fill(`${name} revisado`);
  await page.getByRole("button", { name: /Etapa 6: Observações/ }).click();
  await page.getByRole("button", { name: "Salvar cadastro" }).click();
  await expect(page.getByRole("link", { name: `Editar ${name} revisado`, exact: true })).toBeVisible();
});
