import { expect, test, type Browser, type Page } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

for (const width of [1440, 390]) {
  test(`login e recuperação compartilham a apresentação em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });

    for (const [path, heading] of [
      ["/login?etapa=entrar", "Acesse sua conta"],
      ["/recuperar-senha", "Esqueceu a senha?"],
    ]) {
      await page.goto(path);
      await expect(page).toHaveTitle("Eklesias - Gestão de Igrejas");
      await expect(page.locator("form input:visible").first()).toBeVisible();
      const shell = page.getByRole("main").filter({ has: page.locator("form") });
      const title = shell.getByRole("heading", { name: heading, exact: true });
      await expect(title).toBeVisible();
      const logo = shell.getByRole("img", { name: "Eklesias", exact: true });
      await expect(logo).toBeVisible();
      await expect(logo).toHaveCSS("width", width === 1440 ? "216px" : "138px");
      const artwork = width === 1440 ? "eklesias-horizontal-colorida.svg" : "compacta.svg";
      expect(await logo.evaluate(el => getComputedStyle(el).backgroundImage)).toContain(artwork);
      const activePreloads = () => page.locator('link[rel="preload"][as="image"][href^="/identidade/"]').evaluateAll(
        links => links.filter(link => matchMedia(link.getAttribute("media") ?? "").matches)
          .map(link => link.getAttribute("href")!.split("/").pop()).sort(),
      );
      await expect.poll(activePreloads).toEqual(width === 1440
        ? ["eklesias-b3-branco.svg", artwork, "painel-inferior.svg", "painel-superior.svg"]
        : ["celular-inferior.svg", "celular-superior.svg", artwork]);
      const mark = (await logo.boundingBox())!;
      expect(mark.y + mark.height).toBeLessThan((await title.boundingBox())!.y);
      const card = shell.locator("form").locator("..");
      const cardBounds = (await card.boundingBox())!;
      const panel = shell.locator("aside");
      if (width === 1440) {
        await expect(card).toHaveCSS("background-color", "rgb(255, 255, 255)");
        expect(cardBounds.width).toBe(480);
        await expect(panel).toHaveCSS("background-color", "rgb(65, 91, 165)");
        expect((await panel.boundingBox())?.width).toBe(width / 2);
        await expect(panel.getByRole("listitem")).toHaveText(["Membros", "Congregações", "Financeiro"]);
      } else {
        await expect(panel).toBeHidden();
        await expect(title).toHaveCSS("text-align", "center");
        if (path.startsWith("/login")) {
          await expect(title).toHaveCSS("font-family", /Poppins/);
          await expect(title).toHaveCSS("font-size", "30px");
          await expect(shell.getByText("Que bom ter você de volta!")).toBeVisible();
        }
        expect(cardBounds.x).toBeGreaterThan(0);
        expect(cardBounds.width).toBeLessThan(width);
        if (path.startsWith("/login")) {
          const password = (await page.getByLabel("Senha", { exact: true }).filter({ visible: true }).boundingBox())!;
          const recovery = (await page.getByRole("link", { name: "Esqueci minha senha" }).boundingBox())!;
          expect(recovery.y).toBeGreaterThanOrEqual(password.y + password.height);
        }
      }
    }
  });
}

test("o login móvel separa a marca do título como na recuperação de senha", async ({ page }) => {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    await page.setViewportSize({ width, height });
    const gap = async () => {
      const logo = (await page.getByRole("img", { name: "Eklesias", exact: true }).boundingBox())!;
      const title = (await page.locator("h1:visible").boundingBox())!;
      return title.y - logo.y - logo.height;
    };
    await page.goto("/login?etapa=entrar");
    await expect(page.getByRole("button", { name: "Entrar", exact: true })).toBeInViewport({ ratio: 1 });
    const loginGap = await gap();
    await page.getByRole("link", { name: "Esqueci minha senha" }).click();
    await expect(page.getByRole("button", { name: "Enviar instruções" })).toBeVisible();
    expect(loginGap).toBeGreaterThanOrEqual(32);
    expect(loginGap).toBeCloseTo(await gap(), 0);
  }
});

test("a marca acompanha os limites do login sem cobrir o título", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/login?erro=sessao-expirada");
  const logo = page.getByRole("img", { name: "Eklesias", exact: true });
  const title = page.getByRole("heading", { name: "Acesse sua conta" });
  await expect(page.getByRole("main").getByRole("alert")).toContainText("sessão expirou");
  for (const [width, height, logoWidth] of [
    [320, 568, 113], [640, 700, 113], [640, 701, 138],
    [641, 844, 216], [1040, 844, 216], [1041, 844, 216],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(logo).toHaveCSS("width", logoWidth + "px");
    await expect(logo).toBeInViewport({ ratio: 1 });
    const mark = (await logo.boundingBox())!;
    expect(mark.y + mark.height).toBeLessThan((await title.boundingBox())!.y);
    await expect(page.locator("aside")).toBeVisible({ visible: width > 1040 });
  }
});

test("o foco e a visibilidade da senha funcionam no login compacto", async ({ page, browserName }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/login?etapa=entrar");
  const password = page.getByLabel("Senha", { exact: true });
  await page.getByRole("textbox", { name: "E-mail" }).focus();
  await page.keyboard.press("Tab");
  await expect(password).toBeFocused();
  await expect(password).toHaveCSS("outline-width", "3px");
  // O WebKit no macOS usa Option + Tab para incluir botões e links.
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  const toggle = page.getByRole("button", { name: "Mostrar senha" });
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveCSS("outline-width", "2px");
  await page.keyboard.press("Enter");
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Ocultar senha" }).click();
  await expect(password).toHaveAttribute("type", "password");
});

test("primeira visita no celular apresenta as boas-vindas e o retorno abre o formulário", async ({ page, browserName }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Bem-vindo ao Eklesias" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "E-mail" })).toHaveCount(0);
  const enter = page.getByRole("link", { name: "Entrar", exact: true });
  await expect(enter).toBeInViewport();
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  await expect(enter).toBeFocused();
  await expect(enter).toHaveCSS("outline-color", "rgb(53, 75, 142)");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Acesse sua conta" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("textbox", { name: "E-mail" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Bem-vindo ao Eklesias" })).toHaveCount(0);
});

test("um link para uma área restrita leva ao login com o destino original", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/membros?status=ACTIVE");
  await expect(page.getByRole("heading", { name: "Acesse sua conta" })).toBeVisible();
  await expect(page.locator('form:visible input[name="next"]')).toHaveValue("/membros?status=ACTIVE");
});

test("link expirado permite solicitar outro e corrigir o e-mail em uma tela baixa", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 430 });
  await page.goto("/login?erro=link-invalido");
  await page.getByRole("link", { name: "Solicitar novo link" }).click();
  await page.getByRole("button", { name: "Enviar instruções" }).click();
  const email = page.getByRole("textbox", { name: "E-mail" });
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await email.fill("pessoa@example.org");
  await expect(email).toBeInViewport();
  const viewport = await page.evaluate(() => ({
    available: document.documentElement.clientWidth,
    content: document.body.scrollWidth,
  }));
  expect(viewport.content).toBe(viewport.available);
});

test("voltar da recuperação mantém o rótulo associado ao e-mail do formulário ativo", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Esqueci minha senha" }).click();
  await expect(page.getByRole("heading", { name: "Esqueceu a senha?" })).toBeVisible();
  await page.getByText("E-mail", { exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("textbox", { name: "E-mail", exact: true })).toBeFocused();
  await page.getByRole("link", { name: "Voltar para o login" }).click();
  await expect(page.getByRole("heading", { name: "Acesse sua conta" })).toBeVisible();
  await page.getByText("E-mail", { exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("textbox", { name: "E-mail", exact: true })).toBeFocused();
});

test("as boas-vindas e o formulário respeitam a disponibilidade de cadastro", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 568 });
  await page.goto("/login");
  const welcome = page.getByRole("region", { name: "Bem-vindo ao Eklesias" });
  const register = welcome.getByRole("link", { name: "Cadastrar a primeira conta" });
  const invitation = welcome.getByText("Primeiro acesso? Use o convite da sua igreja.");
  await expect(welcome.getByRole("heading")).toHaveCSS("font-family", /Poppins/);
  await expect(register.or(invitation)).toBeVisible();
  if (await invitation.isVisible()) {
    await expect(register).toHaveCount(0);
    await page.goto("/cadastro");
    await expect(page.getByRole("main").getByText(/O cadastro inicial já foi concluído/)).toBeVisible();
    return;
  }
  await register.click();
  const name = page.getByRole("textbox", { name: "Nome completo" });
  await expect(name).toBeVisible();
  await expect(page.getByRole("heading", { name: "Crie a primeira conta" })).toHaveCSS("font-family", /Poppins/);
  await expect(name).toHaveCSS("background-color", "rgb(241, 244, 252)");
  const bounds = (await name.boundingBox())!;
  const email = page.getByRole("textbox", { name: "E-mail" });
  expect((await email.boundingBox())!.y).toBeGreaterThan(bounds.y + bounds.height);
  await page.getByRole("checkbox").check();
  const submit = page.getByRole("button", { name: "Criar minha conta" });
  await submit.scrollIntoViewIfNeeded();
  await expect(submit).toBeInViewport();
  await submit.click();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await page.getByRole("link", { name: "Entrar no sistema" }).click();
  await expect(page.getByRole("heading", { name: "Acesse sua conta" })).toBeVisible();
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
    await expect(page).toHaveURL(/\/login\?etapa=entrar$/);
  }
});

test("a entrada mobile ocupa a área visível sem rolagem vazia", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/login");
  async function checkSurface() {
    await page.evaluate(() => document.fonts.ready);
    const surface = await page.evaluate(() => ({
      overflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      bodyColor: getComputedStyle(document.body).backgroundColor,
      rootColor: getComputedStyle(document.documentElement).backgroundColor,
    }));
    expect(surface.overflow).toBeLessThanOrEqual(1);
    expect(surface.bodyColor).toBe("rgb(255, 255, 255)");
    expect(surface.rootColor).toBe("rgb(255, 255, 255)");
  }
  await expect(page.getByRole("heading", { name: "Bem-vindo ao Eklesias" })).toBeVisible();
  await checkSurface();
  await page.getByRole("link", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "E-mail" })).toBeVisible();
  await checkSurface();
  await expect(page.locator('head meta[name="theme-color"]')).toHaveAttribute("content", "#ffffff");
});

test("o login móvel abre o painel no topo mesmo depois de carregar os aniversariantes", async ({ page }) => {
  const email = process.env.E2E_AUTH_EMAIL;
  const password = process.env.E2E_AUTH_PASSWORD;
  test.skip(!email || !password, "Requer uma conta administrativa com indicadores e aniversariantes.");
  await page.setViewportSize({ width: 375, height: 790 });
  await page.goto("/login?etapa=entrar");
  await page.getByRole("textbox", { name: "E-mail" }).fill(email!);
  await page.getByLabel("Senha", { exact: true }).filter({ visible: true }).fill(password!);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "Período dos aniversariantes" })).toBeVisible();
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await expect(page.getByRole("article", { name: "Total de membros" })).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("mede o formulário visível e uma única chegada ao painel após o login", async ({ page }) => {
  const email = process.env.E2E_AUTH_EMAIL;
  const password = process.env.E2E_AUTH_PASSWORD;
  test.skip(process.env.VERCEL_TARGET_ENV !== "staging" || !email || !password,
    "Requer telemetria de staging e uma conta administrativa de teste.");
  const samples: { name: string; durationMs: number }[] = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname !== "/api/telemetry/web-vitals") return;
    const sample = request.postDataJSON();
    if (sample?.name?.startsWith("login.")) samples.push(sample);
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Bem-vindo ao Eklesias" })).toBeVisible();
  expect(samples).toEqual([]);
  await page.getByRole("link", { name: "Entrar", exact: true }).click();
  await expect.poll(() => samples.map(sample => sample.name)).toEqual(["login.form.ready"]);
  const enter = page.getByRole("button", { name: "Entrar", exact: true });
  await enter.click();
  await expect(page.getByRole("textbox", { name: "E-mail" })).toHaveAttribute("aria-invalid", "true");
  await page.getByRole("textbox", { name: "E-mail" }).fill(email!);
  await page.getByLabel("Senha", { exact: true }).filter({ visible: true }).fill(password!);
  await enter.click();
  const indicator = page.getByRole("article", { name: "Total de membros" });
  await expect(indicator).toBeVisible();
  await expect.poll(() => samples.map(sample => sample.name)).toEqual(["login.form.ready", "login.dashboard.ready"]);
  for (const sample of samples) {
    expect(Object.keys(sample).sort()).toEqual(["durationMs", "name"]);
    expect(sample.durationMs).toBeGreaterThanOrEqual(0);
  }
  await page.reload();
  await expect(indicator).toBeVisible();
  expect(samples).toHaveLength(2);
});


test("redefinição sem sessão permite recuperar o acesso antes de digitar a nova senha", async ({ page }) => {
  await page.goto("/redefinir-senha");
  await expect(page.getByLabel("Nova senha", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Enviar instruções" })).toBeVisible();
});

test("o cadastro reserva a altura do formulário durante a consulta de disponibilidade", async ({ browser, page, baseURL }) => {
  test.skip(process.env.E2E_FIRST_CHURCH !== "1", "Requer uma instância local vazia.");
  await checkFormGeometry(browser, page, new URL("/cadastro", baseURL), "Verificando disponibilidade do cadastro", 5);
});

test("a primeira conta configura a igreja e sai do assistente ao retornar", async ({ page, baseURL }) => {
  test.skip(process.env.E2E_FIRST_CHURCH !== "1", "Requer uma instância local vazia.");
  expect(new URL(baseURL!).hostname).toBe("127.0.0.1");
  await page.goto("/cadastro");
  const form = page.locator("form:visible");
  const password = crypto.randomUUID() + "Az1";
  await form.getByLabel("Nome completo").fill("Responsável de teste");
  await form.getByLabel("E-mail", { exact: true }).fill(`primeira-${crypto.randomUUID()}@example.invalid`);
  await form.getByLabel("Senha", { exact: true }).fill(password);
  await form.getByLabel("Confirmar senha", { exact: true }).fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Criar minha conta" }).click();
  const next = page.getByRole("button", { name: "Continuar" });
  await page.locator('input:visible[name="church_name"]').fill("Igreja de teste");
  await next.click();
  for (const [name, value] of Object.entries({ address: "Rua de teste", district: "Centro", city: "Goiânia", state: "GO" })) {
    await page.locator(`input:visible[name="${name}"]`).fill(value);
  }
  await next.click();
  await page.locator('input:visible[name="senior_pastor_name"]').fill("Responsável de teste");
  await next.click();
  await next.click();
  await page.getByRole("button", { name: "Concluir configuração" }).click();
  await expect(page.getByRole("heading", { name: "Visão geral", exact: true })).toBeVisible();
  await page.goto("/onboarding");
  await expect(page).toHaveURL(new URL("/", baseURL).href);
});

test("a prévia de carregamento reserva o espaço dos campos e do botão de acesso", async ({ browser, page, baseURL }) => {
  await checkFormGeometry(browser, page, new URL("/login?etapa=entrar", baseURL), "Preparando formulário de acesso", 3);
});

test("a recuperação reserva o espaço do e-mail e do botão durante o carregamento", async ({ browser, page, baseURL }) => {
  await checkFormGeometry(browser, page, new URL("/recuperar-senha", baseURL), "Carregando formulário de recuperação", 2);
});

async function checkFormGeometry(browser: Browser, page: Page, url: URL, loadingLabel: string, count: number) {
  const loading = await browser.newPage({
    javaScriptEnabled: false, reducedMotion: "reduce", storageState: { cookies: [], origins: [] },
  });
  try {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1440, 900]]) {
      await Promise.all([loading, page].map(async tab => {
        await tab.setViewportSize({ width, height });
        await tab.goto(url.href);
        await tab.evaluate(() => document.fonts.ready);
      }));
      const skeleton = loading.getByLabel(loadingLabel);
      await expect(skeleton).toBeVisible();
      const placeholders = skeleton.locator('div[aria-hidden="true"] > div > div > span, div[aria-hidden="true"] > span:last-child');
      const controls = page.locator('form input:not([type="checkbox"]):visible, form button[type="submit"]:visible');
      await expect(placeholders).toHaveCount(count);
      await expect(controls).toHaveCount(count);
      for (let i = 0; i < count; i++) {
        const slot = (await placeholders.nth(i).boundingBox())!;
        const control = (await controls.nth(i).boundingBox())!;
        for (const key of ["x", "y", "width", "height"] as const) {
          expect.soft(Math.abs(slot[key] - control[key]), `${width}px, controle ${i}, ${key}`).toBeLessThanOrEqual(1);
        }
      }
    }
  } finally {
    await loading.close();
  }
}
