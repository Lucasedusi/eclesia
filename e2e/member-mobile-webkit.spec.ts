import { devices, expect, test } from "@playwright/test";

test.use({ ...devices["iPhone 13"], browserName: "webkit" });

test("Editar cadastro abre o formulário mobile com os dados da ficha selecionada", async ({ page }) => {
  test.skip(!process.env.E2E_MEMBER_REPORT_FIXTURE || !process.env.E2E_STORAGE_STATE, "Requer os membros fictícios locais.");
  await page.goto("/membros");
  const member = page.getByRole("button", { name: /^Ver ficha de/ }).first();
  const name = await member.locator("strong").innerText();
  await member.tap();
  const edit = page.getByRole("dialog").getByRole("link", { name: "Editar cadastro" });
  const href = await edit.getAttribute("href");
  expect(href).toMatch(/^\/membros\/[\w-]+\/editar$/);
  await edit.tap();
  await expect(page).toHaveURL(url => url.pathname === href);

  const steps = page.getByRole("list", { name: "Etapas do formulário de membros" });
  await expect(steps.getByRole("button")).toHaveCount(6);
  // During navigation the whole row can move between separate boundingBox calls.
  const positions = await steps.getByRole("button").evaluateAll(buttons =>
    buttons.map(button => button.getBoundingClientRect().y),
  );
  expect(positions).toHaveLength(6);
  expect(Math.max(...positions)).toBeCloseTo(Math.min(...positions), 0);
  await expect(page.getByRole("heading", { name: `Editar ${name}` })).toBeHidden();
  await expect(page.getByRole("textbox", { name: "Nome completo *" })).toHaveValue(name);
  await page.getByRole("button", { name: "Próximo", exact: true }).tap();
  await expect(steps.getByRole("button", { name: /Contato e Endereço/ })).toHaveAttribute("aria-current", "step");
  await page.getByRole("link", { name: "Voltar para membros" }).tap();
  await expect(page).toHaveURL(/\/membros$/);
});

test("fecha a ficha na posição de origem e alcança o fim da etapa", async ({ page }) => {
  test.skip(!process.env.E2E_MEMBER_REPORT_FIXTURE || !process.env.E2E_STORAGE_STATE, "Requer os membros fictícios locais.");
  await page.goto("/membros");
  const member = page.getByRole("button", { name: /^Ver ficha de/ }).nth(10);
  await member.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const tappedAt = await member.evaluateHandle(el => {
    let position = 0;
    el.addEventListener("click", () => { position = scrollY; }, { once: true, capture: true });
    return () => position;
  });
  await member.tap();
  const details = page.getByRole("dialog", { name: "Ficha do membro", exact: true });
  await expect(details.getByRole("link", { name: "Editar cadastro" })).toBeVisible();
  await expect.poll(() => details.evaluate(el => Math.round(el.getBoundingClientRect().bottom - innerHeight))).toBe(0);
  await details.getByRole("button", { name: "Fechar modal" }).tap();
  const position = await tappedAt.evaluate(read => read());
  await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(position, 0);
  await page.getByRole("link", { name: "Novo membro" }).tap();
  const jump = page.getByRole("button", { name: "Ir para o fim da etapa" });
  await jump.tap();
  await expect(jump).toBeHidden();
  await expect(page.getByRole("button", { name: "Próximo", exact: true })).toBeInViewport({ ratio: 1 });
});

test("abre a ficha com a identidade, mantém o rodapé estável e troca de seção pelo menu", async ({ page }) => {
  test.skip(!process.env.E2E_MEMBER_REPORT_FIXTURE || !process.env.E2E_STORAGE_STATE, "Requer os membros fictícios locais.");
  await page.goto("/membros");
  const gate = Promise.withResolvers<void>();
  await page.route("**/membros*", async route => {
    if (route.request().method() === "POST") await gate.promise;
    await route.continue();
  });
  const row = page.getByRole("button", { name: /^Ver ficha de/ }).first();
  const name = await row.locator("strong").innerText();
  const dialog = page.getByRole("dialog", { name: "Ficha do membro", exact: true });
  const edit = dialog.getByRole("link", { name: "Editar cadastro" });
  const menu = dialog.getByRole("button", { name: "Seções da ficha" });
  const opening = await row.evaluateHandle(button => {
    let panelVisible = false;
    button.addEventListener("click", () => requestAnimationFrame(() => {
      const panel = document.querySelector("[role=dialog]");
      panelVisible = !!panel?.contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2));
    }), { once: true, capture: true });
    const atRequest = Promise.withResolvers<boolean>();
    const fetch = window.fetch.bind(window);
    window.fetch = (input, options) => {
      if (new Headers(options?.headers).has("next-action")) {
        atRequest.resolve(panelVisible);
        window.fetch = fetch;
      }
      return fetch(input, options);
    };
    return () => atRequest.promise;
  });
  try {
    await row.tap();
    expect(await opening.evaluate(read => read())).toBe(true);
    await expect(dialog.getByRole("heading", { name, exact: true })).toHaveCSS("font-size", "13px");
    await expect(dialog.getByRole("status", { name: "Carregando ficha do membro" })).toBeVisible();
    await expect(edit).toBeInViewport({ ratio: 1 });
    const bounds = await edit.boundingBox();
    expect(bounds!.width).toBeGreaterThan((await dialog.boundingBox())!.width * 0.9);
    await expect(dialog).not.toHaveAttribute("aria-describedby");
    const close = await dialog.getByRole("button", { name: "Fechar modal" }).boundingBox();
    expect(close!.x).toBeLessThan(32);
    expect((await menu.boundingBox())!.x).toBeGreaterThan(bounds!.width - 44);
    gate.resolve();
    await expect(menu).toBeEnabled();
    expect(await edit.boundingBox()).toEqual(bounds);
    await expect(dialog.getByRole("button", { name: /Baixar ficha|Gerar credencial/i })).toHaveCount(0);
    await expect(dialog.getByRole("navigation", { name: "Seções da ficha" })).toBeHidden();
    await menu.tap();
    const sections = dialog.getByRole("navigation", { name: "Seções da ficha" });
    await expect(sections.getByRole("button")).toHaveText(["Histórico eclesiástico", "Eventos", "Financeiro"]);
    await sections.getByRole("button", { name: "Eventos" }).tap();
    await expect(sections).toBeHidden();
    await menu.tap();
    await expect(sections.getByRole("button", { name: "Eventos" })).toHaveAttribute("aria-current", "true");
    await sections.getByRole("button", { name: "Histórico eclesiástico" }).tap();
    await expect(dialog.getByRole("heading", { name: "Linha do tempo" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Adicionar evento" })).toHaveCount(0);
    await menu.tap();
    await sections.getByRole("button", { name: "Financeiro" }).tap();
    await expect(dialog.getByText("Entradas", { exact: true })).toBeVisible();
    await expect(dialog.getByRole("combobox", { name: "Categoria" })).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: /^(PDF|Excel|Imprimir extrato)$/ })).toHaveCount(0);
    await expect(dialog.locator("article").filter({ hasText: /Saídas|Cancelados/ })).toHaveCount(0);
    await menu.tap();
    await expect(sections.getByRole("button", { name: "Documentos" })).toHaveCount(0);
    await sections.getByRole("button", { name: "Dados de cadastro" }).tap();
    await expect(dialog.getByRole("heading", { name: "Identificação e vínculo" })).toBeVisible();
  } finally { gate.resolve(); }
});

test("filtros ocupam a tela desde o primeiro quadro e só o corpo rola", async ({ page }) => {
  test.skip(!process.env.E2E_MEMBER_REPORT_FIXTURE || !process.env.E2E_STORAGE_STATE, "Requer os membros fictícios locais.");
  await page.setViewportSize({ width: 390, height: 568 });
  await page.goto("/membros");
  const trigger = page.getByRole("button", { name: "Abrir filtros de membros" });
  await trigger.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const opening = await trigger.evaluateHandle(el => {
    const frame = new Promise(resolve => el.addEventListener("click", () => {
      const top = scrollY;
      requestAnimationFrame(() => {
        const rect = document.querySelector('[role="dialog"]')?.getBoundingClientRect();
        resolve({ top, width: rect?.width, bottom: rect?.bottom });
      });
    }, { once: true }));
    return () => frame as Promise<{ top: number; width: number; bottom: number }>;
  });
  await trigger.tap();
  const first = await opening.evaluate(read => read());
  expect([first.width, first.bottom]).toEqual([390, 568]);
  const dialog = page.getByRole("dialog", { name: "Filtros de membros" });
  const body = dialog.locator("[data-modal-body]");
  await body.evaluate(el => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));
  expect(await body.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => scrollY)).toBe(first.top);
  await expect(dialog.getByRole("button", { name: "Aplicar filtros" })).toBeInViewport({ ratio: 1 });
  await dialog.getByRole("button", { name: "Fechar modal" }).tap();
  await expect(dialog).toBeHidden();
  expect(await page.evaluate(() => scrollY)).toBe(first.top);
});

test("pesquisa rápida por toque abre a ficha e permite consultar os cargos sob demanda", async ({ page }) => {
  test.skip(!process.env.E2E_MEMBER_REPORT_FIXTURE || !process.env.E2E_STORAGE_STATE, "Requer os membros fictícios locais.");
  await page.goto("/");
  await page.getByRole("banner").getByRole("button", { name: "Pesquisar membros" }).tap();
  const search = page.getByRole("dialog", { name: "Pesquisar membros" });
  await search.getByRole("textbox").fill("Ana");
  await search.getByRole("button", { name: "Ver ficha de Ana de Teste" }).tap();
  const details = page.getByRole("dialog", { name: "Ficha do membro", exact: true });
  await details.locator("details summary").tap();
  await details.getByRole("button", { name: "Editar Cargo" }).tap();
  const editor = page.getByRole("dialog", { name: "Editar Cargo", exact: true });
  await expect(editor.getByRole("combobox").locator("option").nth(1)).toBeAttached();
});
