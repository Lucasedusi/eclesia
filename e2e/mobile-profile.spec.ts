import { expect, test } from "@playwright/test";
import { version } from "../package.json";

test.describe("Perfil no aplicativo", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("mantém as preferências do desktop e alinha os dois títulos no celular", async ({ page }) => {
    test.skip(!process.env.E2E_STORAGE_STATE, "Requer uma sessão de teste.");
    await page.goto("/perfil");
    const personal = page.getByRole("heading", { name: "Dados pessoais" });
    const security = page.getByRole("heading", { name: "Segurança da conta" });
    await expect(personal).toBeVisible();
    await expect(security).toBeVisible();
    const controls = page.locator('[name="phone"], [name="locale"], [name="timezone"]');
    await expect(controls.filter({ visible: true })).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: "WhatsApp", exact: true })).toBeVisible();
    const personalTitle = (await personal.boundingBox())!;
    const securityTitle = (await security.boundingBox())!;
    const icon = (await page.locator("aside:has(h2) svg").filter({ visible: true }).first().boundingBox())!;
    expect(securityTitle.x).toBeCloseTo(personalTitle.x, 0);
    expect(icon.x + icon.width).toBeLessThan(securityTitle.x);
    expect(icon.y).toBeLessThan(securityTitle.y + securityTitle.height);
    await expect(page.getByRole("link", { name: "Alterar minha senha" })).toHaveAttribute("href", "/redefinir-senha");
    const exit = page.getByRole("button", { name: "Sair do aplicativo" });
    await expect(page.getByRole("main").locator("footer")).toContainText("Eklesias");
    await expect(page.getByRole("main").getByText("Versão " + version)).toBeVisible();
    await exit.click();
    const confirm = page.getByRole("dialog");
    await confirm.getByRole("button", { name: "Cancelar" }).click();
    await expect(confirm).toHaveCount(0);
    await expect(page).toHaveURL(/\/perfil$/);
    const form = page.getByRole("main").locator("form:visible");
    const fields = () => form.evaluate(el =>
      Array.from(new FormData(el as HTMLFormElement).keys()).filter(key => !key.startsWith("$ACTION_")));
    expect(await fields()).toEqual(["fullName", "displayName", "whatsapp"]);
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(controls.filter({ visible: true })).toHaveCount(3);
    await expect.poll(fields).toEqual(["fullName", "displayName", "phone", "whatsapp", "locale", "timezone"]);
    await expect(exit).toBeHidden();
  });

  test("sair pede confirmação e encerra a sessão", async ({ page }) => {
    const email = process.env.E2E_AUTH_EMAIL;
    const password = process.env.E2E_AUTH_PASSWORD;
    test.skip(!email || !password, "Requer credenciais de teste descartáveis.");
    await page.context().clearCookies();
    await page.goto("/login?etapa=entrar&next=/perfil");
    await page.getByRole("textbox", { name: "E-mail" }).fill(email!);
    await page.getByLabel("Senha", { exact: true }).filter({ visible: true }).fill(password!);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page).toHaveURL(/\/perfil$/);
    await page.getByRole("button", { name: "Sair do aplicativo" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sair", exact: true }).click();
    await expect(page).toHaveURL(/\/login\?etapa=entrar$/);
    await page.goto("/perfil");
    await expect(page).toHaveURL(/\/login/);
  });
});
