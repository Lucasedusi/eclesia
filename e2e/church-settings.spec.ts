import { expect, test, type Locator, type Page } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import sharp from "sharp";

// The local fixture maps each access label below to a Playwright storageState file.
// The missing profile has both write permissions and a church without an active app_settings row.
const fixturePath = process.env.E2E_SETTINGS_FIXTURE;
const local = /^http:\/\/(?:localhost|127\.0\.0\.1):/.test(process.env.E2E_BASE_URL ?? "");
const sessions: Record<string, string> = local && fixturePath ? JSON.parse(readFileSync(fixturePath, "utf8")) : {};

for (const access of ["both", "institution", "preferences", "readonly", "missing"]) {
  test.describe(`Configurações com acesso ${access}`, () => {
    test.skip(!sessions[access], "Requer sessões fictícias da igreja de teste local.");
    test.use({ storageState: sessions[access] });
    test("oferece e persiste apenas as alterações disponíveis", async ({ page }) => {
      await page.goto("/configuracoes");
      const contact = page.getByRole("textbox", { name: access === "institution" ? "WhatsApp" : "Telefone", exact: true });
      const prefix = page.getByRole("textbox", { name: "Prefixo", exact: true });
      const save = page.getByRole("button", { name: "Salvar configurações" });
      if (access === "readonly") {
        await expect(contact).toBeDisabled();
        await expect(prefix).toBeDisabled();
        await expect(save).toHaveCount(0);
        return;
      }
      await expect(save).toBeDisabled();
      if (access === "missing") {
        const alert = page.getByRole("alert").filter({ hasText: "Não foi possível carregar as preferências" });
        await expect(alert).toBeVisible();
        await alert.getByRole("button", { name: "Tentar novamente" }).click();
        await expect(alert.getByRole("button", { name: "Tentar novamente" })).toBeEnabled();
        await expect(prefix).toHaveCount(0);
        await expect(page.getByRole("spinbutton", { name: "Quantidade de dígitos" })).toHaveCount(0);
      }
      const suffix = randomUUID().slice(0, 7);
      if (access === "preferences") await expect(contact).toBeDisabled();
      else await contact.fill(suffix);
      if (access === "institution") await expect(prefix).toBeDisabled();
      const displayName = page.getByRole("textbox", { name: "Nome de exibição" });
      if (access === "preferences") await displayName.fill(suffix);
      if (access === "both") await prefix.fill(suffix);
      await save.click();
      await expect(page.getByRole("status").filter({ hasText: "Configurações atualizadas com sucesso." })).toBeVisible();
      await page.reload();
      if (access !== "preferences") await expect(contact).toHaveValue(suffix);
      if (access === "preferences") await expect(displayName).toHaveValue(suffix);
      if (access === "both") await expect(prefix).toHaveValue(suffix.toUpperCase());
    });
  });
}

async function expectStableSave(page: Page, button: Locator, pendingName: string) {
  const size = await button.boundingBox();
  expect(size).not.toBeNull();
  let release = () => {};
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/configuracoes", async route => {
    if (route.request().method() === "POST") await gate;
    await route.continue();
  }, { times: 1 });
  try {
    await button.click();
    const pending = page.getByRole("button", { name: pendingName, exact: true });
    await expect(pending).toBeDisabled();
    expect(await pending.boundingBox()).toMatchObject({ width: size!.width, height: size!.height });
  } finally {
    release();
  }
}

test.describe("Prévia da logo e retorno do salvamento", () => {
  test.skip(!sessions.both, "Requer igreja e Storage de teste locais.");
  test.use({ storageState: sessions.both });
  test("mantém as dimensões dos botões e apresenta os resultados no toast", async ({ page }) => {
    await page.goto("/configuracoes");
    await page.getByRole("textbox", { name: "Razão social", exact: true }).fill("Igreja de teste " + randomUUID());
    await expectStableSave(page, page.getByRole("button", { name: "Salvar configurações" }), "Salvando configurações");
    const success = page.getByRole("status").filter({ hasText: "Configurações atualizadas com sucesso." });
    await expect(success).toBeVisible();
    await expect(page.locator("form").getByText("Configurações atualizadas com sucesso.")).toHaveCount(0);
    await success.getByRole("button", { name: "Fechar notificação" }).click();

    const bytes = await sharp(randomBytes(800 * 400 * 3), { raw: { width: 800, height: 400, channels: 3 } }).png().toBuffer();
    await page.getByLabel("Selecionar logo oficial", { exact: true }).filter({ visible: true }).setInputFiles({ name: "logo-teste.png", mimeType: "image/png", buffer: bytes });
    await expectStableSave(page, page.getByRole("button", { name: "Salvar logo" }), "Enviando logo");
    await expect(page.getByRole("status").filter({ hasText: "Logo da carteirinha atualizada." })).toBeVisible();
    const image = page.getByRole("img", { name: "Logo atual da carteirinha" });
    await expect(image).toHaveAttribute("src", /^data:image\/webp;base64,/);
    const src = await image.getAttribute("src");
    const thumb = Buffer.from(src!.split(",")[1], "base64");
    expect(await sharp(thumb).metadata()).toMatchObject({ width: 192, height: 96 });
    expect(thumb.length).toBeLessThan(bytes.length / 10);
    await page.reload();
    await expect(image).toHaveAttribute("src", src!);
    await page.getByRole("textbox", { name: "Prefixo", exact: true }).fill("!");
    await page.getByRole("button", { name: "Salvar configurações" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Revise os campos destacados." })).toBeVisible();
    await expect(page.getByText("Use de 1 a 8 letras ou números.")).toBeVisible();
  });
});

test.describe("Atualização da igreja ativa após salvar", () => {
  test.skip(!sessions.both, "Requer sessão da igreja de teste local.");
  test.use({ storageState: sessions.both });
  test("atualiza o nome na navegação e mantém o valor ao voltar para Configurações", async ({ page }) => {
    await page.goto("/configuracoes");
    const name = "Igreja de teste " + randomUUID().slice(0, 8);
    const nameField = page.getByRole("textbox", { name: "Nome da igreja ou campo", exact: true });
    const sidebar = page.locator("footer[title]").filter({ visible: true });
    await nameField.fill(name);
    await page.getByRole("button", { name: "Salvar configurações" }).click();
    await expect(sidebar).toHaveAttribute("title", name);
    await expect(nameField).toHaveValue(name);

    await page.getByLabel("Menu do perfil").filter({ visible: true }).click();
    const switcher = page.getByText("Trocar igreja", { exact: true }).filter({ visible: true });
    if (await switcher.count()) {
      await expect(page.getByRole("button", { name, exact: true })).toHaveAttribute("aria-current", "true");
    }
    await page.getByRole("link", { name: "Meu perfil" }).click();
    await expect(page).toHaveURL(/\/perfil$/);
    await expect(sidebar).toHaveAttribute("title", name);
    await page.goBack();
    await expect(nameField).toHaveValue(name);
    await expect(sidebar).toHaveAttribute("title", name);
  });
});
