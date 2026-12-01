import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

for (const width of [1440, 390]) {
  test(`login e recuperação compartilham a apresentação em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });

    for (const [path, heading] of [
      ["/login", "Acesse sua conta"],
      ["/recuperar-senha", "Esqueceu a senha?"],
      ["/redefinir-senha", "Defina uma nova senha"],
    ]) {
      await page.goto(path);
      await expect(page).toHaveTitle("EKLESIAS");
      await expect(page.locator("form input:visible").first()).toBeVisible();
      const shell = page.getByRole("main").filter({ has: page.locator("form") });
      const title = shell.getByRole("heading", { name: heading, exact: true });
      await expect(title).toBeVisible();
      const card = shell.locator("form").locator("..");
      const cardBounds = (await card.boundingBox())!;
      const brand = shell.locator("section").getByText("EKLESIAS", { exact: true }).filter({ visible: true }).locator("../..");
      const brandBounds = (await brand.boundingBox())!;
      expect(Math.abs(brandBounds.x + brandBounds.width / 2 - cardBounds.x - cardBounds.width / 2)).toBeLessThan(1);
      const panel = shell.locator("aside");
      if (width === 1440) {
        await expect(card).toHaveCSS("background-color", "rgb(255, 255, 255)");
        expect(cardBounds.width).toBe(480);
        expect((await panel.boundingBox())?.width).toBe(width / 2);
        await expect(panel.getByRole("listitem")).toHaveText(["Membros", "Congregações", "Financeiro"]);
      } else {
        await expect(panel).toBeHidden();
        const header = shell.locator("header");
        await expect(header).toBeVisible();
        const headerBounds = (await header.boundingBox())!;
        expect(headerBounds.width).toBe(width);
        await expect(title).toHaveCSS("text-align", "center");
        if (path === "/login") {
          await expect(header.getByRole("heading", { name: heading })).toBeVisible();
          expect(cardBounds.x).toBeGreaterThan(0);
          expect(cardBounds.y).toBeLessThan(headerBounds.y + headerBounds.height);
          await expect(card).toHaveCSS("background-color", "rgb(255, 255, 255)");
          const password = (await page.getByLabel("Senha", { exact: true }).boundingBox())!;
          const recovery = (await page.getByRole("link", { name: "Esqueci minha senha" }).boundingBox())!;
          expect(recovery.y).toBeGreaterThanOrEqual(password.y + password.height);
          continue;
        }
        expect(headerBounds.y + headerBounds.height).toBeLessThan((await title.boundingBox())!.y);
        const field = page.locator("form input:visible").first();
        expect((await field.boundingBox())!.width).toBeGreaterThanOrEqual(width - 48);
      }
    }
  });
}

test("link expirado permite solicitar outro e corrigir o e-mail em uma tela baixa", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 430 });
  await page.goto("/login?erro=link-invalido");
  await page.getByRole("link", { name: "Solicitar novo link" }).click();
  await page.getByRole("button", { name: "Enviar instruções" }).click();
  const email = page.getByRole("textbox", { name: "E-mail" });
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await email.fill("pessoa@example.org");
  await expect(email).toBeInViewport();
  expect(await page.locator("body").evaluate(el => el.scrollWidth)).toBe(320);
});

test("voltar da recuperação mantém o rótulo associado ao e-mail do formulário ativo", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Esqueci minha senha" }).click();
  await page.getByText("E-mail", { exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("textbox", { name: "E-mail", exact: true })).toBeFocused();
  await page.getByRole("link", { name: "Voltar para o login" }).click();
  await page.getByText("E-mail", { exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("textbox", { name: "E-mail", exact: true })).toBeFocused();
});

test("cadastro inicial disponível cabe em uma coluna e permite alcançar o aceite", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 568 });
  await page.goto("/cadastro");
  const name = page.getByRole("textbox", { name: "Nome completo" });
  await expect(name.or(page.getByRole("heading", { name: "Acesse sua conta" }))).toBeVisible();
  test.skip(!await name.isVisible(), "Requer cadastro inicial disponível.");
  const bounds = (await name.boundingBox())!;
  const email = page.getByRole("textbox", { name: "E-mail" });
  expect((await email.boundingBox())!.y).toBeGreaterThan(bounds.y + bounds.height);
  await page.getByRole("checkbox").check();
  const submit = page.getByRole("button", { name: "Criar minha conta" });
  await submit.scrollIntoViewIfNeeded();
  await expect(submit).toBeInViewport();
});

test("entrar e sair duas vezes mantém o login utilizável e a barra de navegação inativa", async ({ page }) => {
  const email = process.env.E2E_AUTH_EMAIL;
  const password = process.env.E2E_AUTH_PASSWORD;
  test.skip(!email || !password, "Requer uma conta administrativa de teste descartável.");
  await page.goto("/login");

  for (let cycle = 0; cycle < 2; cycle++) {
    await page.getByRole("textbox", { name: "E-mail", exact: true }).fill(email!);
    await page.locator("form").filter({ visible: true }).getByLabel("Senha", { exact: true }).fill(password!);
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Visão geral", exact: true })).toBeVisible();
    await page.getByLabel("Menu do perfil", { exact: true }).filter({ visible: true }).click();
    await page.getByRole("button", { name: "Encerrar sessão" }).click();
    await expect(page.getByRole("heading", { name: "Acesse sua conta" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Entrar", exact: true })).toBeEnabled();
    await expect(page.locator(".app-navigation-progress")).toHaveAttribute("data-visible", "false");
    await expect(page).toHaveURL(/\/login$/);
  }
});
