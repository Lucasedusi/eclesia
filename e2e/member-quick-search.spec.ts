import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

type Fixtures = { sessions: Record<string, string>; users: { name: string; access: string }[] };
const path = process.env.E2E_MEMBER_REPORT_FIXTURE;
const fixture: Fixtures | null = path ? JSON.parse(readFileSync(path, "utf8")) : null;
test.skip(!process.env.E2E_STORAGE_STATE || !fixture?.sessions.localViewer, "Requer as sessões locais de member-reports-local.mjs setup --birthdays --dashboard.");
const endpoint = "/api/members/quick-search";
const trigger = (page: Page) => page.getByRole("banner").getByRole("button", { name: "Pesquisar membros" });
const dialog = (page: Page) => page.getByRole("dialog", { name: "Pesquisar membros" });
test.use({ viewport: { width: 390, height: 844 } });

test("a lupa é exclusiva do mobile e só consulta a partir do terceiro caractere", async ({ page }) => {
  const searches: string[] = [];
  page.on("request", req => {
    if (new URL(req.url()).pathname === endpoint) searches.push(req.postDataJSON().search);
  });
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(trigger(page)).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 600 });
  await trigger(page).click();
  const input = dialog(page).getByRole("textbox", { name: "Nome ou matrícula" });
  await expect(input).toBeFocused();
  await input.fill("An");
  await page.waitForTimeout(400);
  expect(searches).toEqual([]);
  await input.pressSequentially("a de", { delay: 30 });
  await expect(dialog(page).getByRole("listitem")).toHaveCount(1);
  expect(searches).toEqual(["Ana de"]);
  await input.fill("Teste");
  await expect(dialog(page).getByRole("listitem")).toHaveCount(5);
  await expect(dialog(page).getByRole("listitem").nth(1).getByRole("link")).toHaveCount(0);
  await dialog(page).getByRole("listitem").last().scrollIntoViewIfNeeded();
  expect(await dialog(page).evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await dialog(page).getByRole("button", { name: "Limpar pesquisa" }).click();
  await expect(input).toHaveValue("");
  await expect(dialog(page).getByRole("listitem")).toHaveCount(0);
  await input.fill("Ana");
  await page.keyboard.press("Escape");
  await expect(trigger(page)).toBeFocused();
  await page.waitForTimeout(400);
  expect(searches).toEqual(["Ana de", "Teste"]);
  await trigger(page).click();
  await expect(input).toHaveValue("");
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(dialog(page)).toHaveCount(0);
});

test("abre o WhatsApp e a ficha pela matrícula sem sair da tela de origem", async ({ page, context }) => {
  await context.route("https://wa.me/**", route => route.fulfill({ status: 200, body: "" }));
  await page.goto("/perfil");
  await trigger(page).click();
  await dialog(page).getByRole("textbox").fill("00001");
  const member = dialog(page).getByRole("listitem");
  await expect(member).toContainText("Congregação de Teste 1");
  const contact = member.getByRole("link", { name: "Abrir WhatsApp de Ana de Teste" });
  const [conversation] = await Promise.all([context.waitForEvent("page"), contact.click()]);
  await expect(conversation).toHaveURL("https://wa.me/5511999998888");
  await conversation.close();
  await member.getByRole("button", { name: "Ver ficha de Ana de Teste" }).click();
  const details = page.getByRole("dialog", { name: "Ficha do membro", exact: true });
  await expect(details.getByText("Professora", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/perfil$/);
  await details.getByRole("button", { name: "Fechar modal" }).click();
  await expect(dialog(page).getByRole("textbox")).toHaveValue("00001");
});

test("respeita os limites de escopo, permissões e os registros arquivados", async ({ browser, baseURL }) => {
  const viewer = await browser.newContext({ baseURL, storageState: fixture!.sessions.localViewer, viewport: { width: 390, height: 800 } });
  try {
    const page = await viewer.newPage();
    await page.goto("/membros");
    await trigger(page).click();
    const input = dialog(page).getByRole("textbox");
    await input.fill("Ana");
    await expect(dialog(page).getByRole("listitem")).toHaveCount(1);
    await expect(dialog(page).getByRole("link")).toHaveCount(0);
    await expect(dialog(page).locator("img")).toHaveCount(0);
    const access = fixture!.users.find(user => user.name === "localViewer")!.access;
    const search = (term: string, accessId = access) => viewer.request.post(endpoint, {
      data: { search: term }, headers: { "X-Eklesias-Access": accessId },
    });
    const own = await search("Ana");
    expect(own.status()).toBe(200);
    expect(own.headers()["cache-control"]).toContain("no-store");
    expect((await own.json()).items).toMatchObject([{ whatsappUrl: null, photoUrl: null }]);
    for (const term of ["ARQUIVADO_TESTE", "OUTRA_IGREJA_TESTE", "00028", "00000000191"]) {
      expect((await (await search(term)).json()).items).toEqual([]);
    }
    expect((await search("Ana", "outro-acesso")).status()).toBe(403);
    expect((await search("An")).status()).toBe(400);
  } finally { await viewer.close(); }
});

test("descarta buscas antigas, indica falha e permite outra pesquisa", async ({ page }) => {
  await page.goto("/");
  await trigger(page).click();
  const input = dialog(page).getByRole("textbox");
  await page.route("**" + endpoint, async route => {
    switch (route.request().postDataJSON().search) {
      case "lenta":
        await new Promise(resolve => setTimeout(resolve, 900));
        await route.fulfill({ json: { items: [] } });
        break;
      case "erro": await route.fulfill({ status: 503 }); break;
      default: await route.continue();
    }
  });
  const started = page.waitForRequest(req => req.url().endsWith(endpoint));
  await input.fill("lenta");
  await started;
  await input.fill("Ana");
  await expect(dialog(page).getByRole("listitem")).toHaveCount(1);
  await page.waitForTimeout(950);
  await expect(dialog(page).getByRole("listitem")).toHaveCount(1);
  await input.fill("erro");
  await expect(dialog(page).getByRole("status")).toContainText("Não foi possível buscar");
  await input.fill("sem resultado");
  await expect(dialog(page).getByRole("status")).toHaveText("Nenhum membro encontrado.");
});
