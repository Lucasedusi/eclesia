import { expect, test } from "@playwright/test";
import { dirname, join } from "node:path";

const fixture = process.env.E2E_FINANCE_FIXTURE;
test.skip(!fixture, "Requer as contas locais de scripts/finance-local.mjs.");

test("convites oferecem os cinco papéis e restringem o escopo por papel", async ({ page }) => {
  await page.goto("/usuarios");
  const form = page.locator("form").filter({ has: page.getByPlaceholder("Nome do usuário") });
  const role = form.getByRole("combobox", { name: "Papel", exact: true });
  const scope = form.getByRole("combobox", { name: "Escopo", exact: true });
  await expect(role.locator("option")).toHaveText([
    "Administrador da Igreja", "Secretário", "Tesoureiro", "Visualizador", "Contador",
  ]);
  await expect(scope.locator("option")).toHaveText(["Toda a igreja", "Congregação"]);
  await role.selectOption("ADMIN");
  await expect(scope).toHaveValue("CHURCH");
  await expect(scope.locator("option")).toHaveCount(1);
  await role.selectOption("ACCOUNTANT");
  await expect(scope).toHaveValue("CONGREGATION");
  await expect(scope.locator("option")).toHaveCount(1);
});

test("tesoureiro acessa o Financeiro e recebe acesso negado ao abrir Eventos", async ({ browser }) => {
  const page = await browser.newPage({ storageState: join(dirname(fixture!), "finance-treasurer-session.json") });
  try {
    await page.goto("/financeiro");
    await expect(page.getByRole("navigation", { name: "Navegação financeira" })).toBeVisible();
    await page.goto("/eventos");
    await expect(page).toHaveURL(/\/acesso-negado$/);
  } finally {
    await page.close();
  }
});

test("Eventos fica disponível ao administrador e oculto para a secretaria de congregação", async ({ page, browser }) => {
  await page.goto("/eventos");
  await expect(page.getByRole("heading", { name: "Eventos", exact: true })).toBeVisible();
  const secretary = await browser.newPage({ storageState: join(dirname(fixture!), "finance-secretary-session.json") });
  try {
    await secretary.goto("/perfil");
    await expect(secretary.getByRole("button", { name: "Salvar perfil" })).toBeVisible();
    await expect(secretary.getByRole("link", { name: "Eventos", exact: true })).toHaveCount(0);
    for (const path of ["/eventos", "/eventos/novo"]) {
      await secretary.goto(path);
      await expect(secretary).toHaveURL(/\/acesso-negado$/);
    }
  } finally { await secretary.close(); }
});

test("visualizador consulta o perfil e pode alterar a própria senha", async ({ browser }) => {
  const page = await browser.newPage({ storageState: join(dirname(fixture!), "finance-observer-session.json") });
  try {
    await page.goto("/perfil");
    await expect(page.getByRole("textbox", { name: "Nome completo" })).toHaveJSProperty("readOnly", true);
    await expect(page.getByRole("button", { name: "Salvar perfil" })).toHaveCount(0);
    await page.getByRole("link", { name: "Alterar minha senha" }).click();
    await expect(page).toHaveURL(/\/redefinir-senha$/);
  } finally {
    await page.close();
  }
});

test("a mesma pessoa alterna entre visualizador e secretário nas suas congregações", async ({ browser }) => {
  const page = await browser.newPage({ storageState: join(dirname(fixture!), "finance-mixed-session.json") });
  try {
    await page.goto("/perfil");
    await expect(page.getByRole("textbox", { name: "Nome completo" })).toHaveJSProperty("readOnly", true);
    await page.getByLabel("Menu do perfil", { exact: true }).filter({ visible: true }).click();
    await page.getByRole("button", { name: "Headquarters · Secretário" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/perfil");
    await expect(page.getByRole("button", { name: "Salvar perfil" })).toBeVisible();
    await page.getByLabel("Menu do perfil", { exact: true }).filter({ visible: true }).click();
    await page.getByRole("button", { name: "Unit A · Visualizador" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/perfil");
    await expect(page.getByRole("button", { name: "Salvar perfil" })).toHaveCount(0);
  } finally {
    await page.close();
  }
});
