import { expect, test, type Page } from "@playwright/test";

test.beforeEach(({ baseURL }) => {
  test.skip(!process.env.E2E_STORAGE_STATE || !baseURL ||
    !["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname),
    "Requer uma sessão fictícia em laboratório local.");
});

test("leva ao primeiro erro de cada etapa e remove a descrição ao corrigir", async ({ page }) => {
  await page.goto("/membros/novo");
  const name = page.locator("#full_name:visible").first();
  const next = page.getByRole("button", { name: "Próximo", exact: true });
  await next.click();
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(name).toHaveAccessibleDescription("Informe o nome completo do membro.");
  await name.fill("Pessoa de Teste");
  await expect(name).not.toHaveAttribute("aria-invalid", "true");
  await expect(name).toHaveAccessibleDescription("");
  await next.click();
  const phone = page.locator("#whatsapp:visible").first();
  await phone.fill("12");
  await page.locator("#country:visible").fill("");
  await page.getByRole("button", { name: /Etapa 6:/ }).click();
  await expect(phone).toBeFocused();
  await expect(phone).toHaveAccessibleDescription(/Informe o WhatsApp/);
  await phone.fill("");
  await next.click();
  await expect(page.locator("#country:visible")).toBeFocused();
  await page.locator("#country:visible").fill("Brasil");
  await page.getByRole("button", { name: /Etapa 6:/ }).click();
  const unit = page.locator("#congregation_id:visible");
  await expect(unit).toBeFocused();
  await expect(unit).toHaveAccessibleDescription("Selecione a congregação.");
  await unit.selectOption({ index: 1 });
  await page.getByRole("button", { name: /Etapa 5:/ }).click();
  await page.locator("#has_holy_spirit_baptism").check();
  await next.click();
  const date = page.locator("#holy_spirit_baptism_date:visible");
  await expect(date).toBeFocused();
  await expect(date).toHaveAccessibleDescription(/Informe a data/);
});

async function documentMenu(page: Page) {
  const title = process.env.E2E_DOCUMENT_TITLE;
  test.skip(!title, "Requer um documento PDF fictício ativo na Central.");
  await page.goto("/documentos");
  const trigger = page.getByRole("button", { name: "Abrir ações de " + title, exact: true });
  await trigger.scrollIntoViewIfNeeded();
  await trigger.focus();
  await trigger.press("Enter");
  return {
    trigger,
    menu: page.getByRole("menu", { name: "Ações de " + title, exact: true }),
    first: page.getByRole("menuitem", { name: "Ver detalhes" }),
  };
}

test("navega pelas ações da Central e devolve o foco ao botão de origem", async ({ page }) => {
  const { trigger, menu, first } = await documentMenu(page);
  await expect(first).toBeFocused();
  await page.evaluate(() => window.dispatchEvent(new Event("scroll")));
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Baixar arquivo" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(menu.getByRole("menuitem").last()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(first).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.press("ArrowUp");
  await expect(menu.getByRole("menuitem").last()).toBeFocused();
  await page.keyboard.press("Home");
  await expect(first).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(menu).toBeHidden();
});

test("encerra a prévia em falha de rede e permite nova abertura pelo teclado", async ({ page }) => {
  const { trigger, first } = await documentMenu(page);
  let interrupted = false;
  await page.route("**/documentos*", async route => {
    if (!interrupted && route.request().headers()["next-action"]) {
      interrupted = true;
      await route.abort("internetdisconnected");
      return;
    }
    await route.continue();
  });
  await first.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("alert")).toContainText("Pré-visualização indisponível");
  expect(interrupted).toBe(true);
  await expect(dialog.getByText(/Preparando visualização/)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await trigger.press("Enter");
  await expect(first).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog.locator("iframe")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("ignora uma falha tardia depois que a prévia foi fechada", async ({ page }) => {
  const second = process.env.E2E_DOCUMENT_SECOND_TITLE;
  test.skip(!second, "Requer um segundo PDF fictício na primeira página.");
  const { first } = await documentMenu(page);
  const pending = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  let intercepted = false;
  await page.route("**/documentos*", async route => {
    if (!intercepted && route.request().headers()["next-action"]) {
      intercepted = true;
      pending.resolve();
      await release.promise;
      await route.abort("internetdisconnected");
      return;
    }
    await route.continue();
  });
  const dialog = page.getByRole("dialog");
  try {
    await first.press("Enter");
    await pending.promise;
    await expect(dialog.getByRole("status")).toContainText("Preparando visualização");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await page.getByRole("button", { name: "Abrir ações de " + second, exact: true }).click();
    await first.press("Enter");
    await expect(dialog).toHaveAccessibleName(second!);
  } finally {
    release.resolve();
  }
  await expect(dialog.locator("iframe")).toBeVisible();
  await expect(dialog.getByRole("alert")).toHaveCount(0);
});
