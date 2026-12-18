import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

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

async function createMember(page: Page, loseResponse = false) {
  const name = `Aaa Teste ${randomUUID()}`;
  await page.goto("/membros");
  await page.getByRole("link", { name: "Novo membro", exact: true }).click();
  await page.locator("#full_name").fill(name);
  await page.getByRole("button", { name: /Etapa 4: Vínculo/ }).click();
  await page.locator("#congregation_id").selectOption({ label: "Congregação de Teste 1" });
  await page.getByRole("button", { name: /Etapa 6: Observações/ }).click();
  let submissions = 0;
  if (loseResponse) {
    await page.route("**/membros/novo*", async route => {
      const request = route.request();
      if (!request.headers()["next-action"] || !request.postData()?.includes(name)) return route.continue();
      submissions++;
      const response = await route.fetch({ maxRedirects: 0 });
      expect(response.status()).toBe(200);
      await route.abort("failed");
    });
  }
  await page.getByRole("button", { name: "Salvar cadastro" }).click();
  await expect(page).toHaveURL(/\/membros$/);
  if (loseResponse) expect(submissions).toBe(1);
  await expect(page.getByRole("status").filter({ hasText: "Membro cadastrado" })).toBeVisible();
  await expect(page.getByRole("link", { name: `Editar ${name}`, exact: true })).toBeVisible();
  return name;
}

test("confirma cadastro e edição na lista uma única vez após salvar", async ({ page, baseURL }) => {
  test.skip(process.env.E2E_MEMBER_SAVE_FIXTURE !== "1" || !process.env.E2E_STORAGE_STATE ||
    !baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname), "Requer uma igreja fictícia local exclusiva para gravação.");
  const name = await createMember(page);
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

for (const mobile of [false, true]) {
  test(`atualiza a busca após editar ${mobile ? "pela ficha no celular" : "pela lista no desktop"}`, async ({ page, baseURL }) => {
    test.skip(process.env.E2E_MEMBER_SAVE_FIXTURE !== "1" || !process.env.E2E_STORAGE_STATE ||
      !baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname), "Requer uma igreja fictícia local exclusiva para gravação.");
    const name = await createMember(page);
    await page.setViewportSize({ width: mobile ? 390 : 1440, height: 844 });
    const search = page.getByRole("textbox", { name: "Pesquisar membros" });
    await search.fill(name);
    await search.press("Enter");
    await expect(page).toHaveURL(url => url.searchParams.get("search") === name);
    const dialog = page.getByRole("dialog", { name: "Ficha do membro", exact: true });
    const button = (text: string) => mobile
      ? page.getByRole("button", { name: "Ver ficha de " + text, exact: true })
      : page.getByRole("link", { name: "Editar " + text, exact: true });
    const changed = name + " " + randomUUID().slice(0, 6);
    for (const [from, to] of [[name, changed], [changed, name]]) {
      await button(from).click();
      if (mobile) await dialog.getByRole("link", { name: "Editar cadastro" }).click();
      await page.locator("#full_name:visible").fill(to);
      await page.getByRole("button", { name: /Etapa 6: Observações/ }).click();
      await page.getByRole("button", { name: "Salvar cadastro" }).click();
      await expect(page.getByRole("status").filter({ hasText: "Cadastro atualizado" })).toBeVisible();
      if (mobile && await dialog.isVisible()) await page.keyboard.press("Escape");
      await expect(button(to)).toBeVisible();
      await expect(button(from)).toHaveCount(0);
      await expect(search).toHaveValue(name);
      await expect(page).toHaveURL(url => url.searchParams.get("search") === name);
    }
  });
}

test("recupera a confirmação perdida após salvar sem repetir a criação", async ({ page, baseURL }) => {
  test.skip(process.env.E2E_MEMBER_SAVE_FIXTURE !== "1" || !process.env.E2E_STORAGE_STATE ||
    !baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname), "Requer uma igreja fictícia local exclusiva para gravação.");
  const name = await createMember(page, true);
  await expect(page.getByRole("link", { name: `Editar ${name}`, exact: true })).toHaveCount(1);
});
