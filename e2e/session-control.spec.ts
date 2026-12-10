import { expect, test } from "@playwright/test";

test.describe("login público", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("exibe a causa do retorno ao login sem iniciar o monitor público", async ({ page }) => {
    const checks: string[] = [];
    page.on("request", req => {
      if (new URL(req.url()).pathname === "/api/auth/session") checks.push(req.method());
    });
    await page.goto("/login?erro=sessao-expirada&next=%2Fmembros");
    await expect(page.locator("form:visible").getByRole("alert")).toContainText("Sua sessão expirou");
    await expect(page.locator('form:visible input[name="next"]')).toHaveValue("/membros");
    expect(checks).toEqual([]);
  });
});

for (const width of [1440, 360]) {
  test(`mantém o formulário ao continuar a sessão em ${width}px`, async ({ page }) => {
    test.skip(!process.env.E2E_STORAGE_STATE, "Requer sessão de teste autenticada.");
    await page.setViewportSize({ width, height: 720 });
    let posts = 0;
    await page.route("**/api/auth/session", route => {
      if (route.request().method() === "POST") posts++;
      const serverNow = Date.now();
      return route.fulfill({ json: {
        id: "test", serverNow, expiresAt: serverNow + (posts ? 1_800_000 : 90_000),
        absoluteAt: serverNow + 28_800_000,
      } });
    });
    await page.goto("/aguardando-liberacao");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await page.evaluate(() => {
      const draft = document.createElement("input");
      draft.id = "draft";
      draft.value = "Rascunho de teste";
      document.body.append(draft);
    });
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    expect(posts).toBe(0);
    await dialog.getByRole("button", { name: "Continuar conectado" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator("#draft")).toHaveValue("Rascunho de teste");
    expect(posts).toBe(1);
  });
}

test("bloqueia o conteúdo sem rede e exige nova entrada ao confirmar a expiração", async ({ page }) => {
  test.skip(!process.env.E2E_STORAGE_STATE, "Requer sessão de teste autenticada.");
  let state = "active";
  await page.route("**/api/auth/session", route => {
    if (state === "offline") return route.abort();
    if (state === "ended") return route.fulfill({ status: 401 });
    const serverNow = Date.now();
    return route.fulfill({ json: {
      id: "test", serverNow, expiresAt: serverNow + 2500, absoluteAt: serverNow + 2500,
    } });
  });
  await page.goto("/aguardando-liberacao");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Voltar e salvar")).toBeVisible();
  await expect(dialog.getByText("Continuar conectado")).toHaveCount(0);
  state = "offline";
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog).toHaveAttribute("data-locked", "true");
  state = "ended";
  // Intercept the navigation so a simulated expiry cannot sign out a real test user.
  await page.route("**/login?**", route => route.fulfill({ contentType: "text/html", body: "Login" }));
  await dialog.getByRole("button", { name: "Verificar sessão" }).click();
  await expect(page).toHaveURL(/erro=sessao-expirada&next=%2Faguardando-liberacao/);
});
