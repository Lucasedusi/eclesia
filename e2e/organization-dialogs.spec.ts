import { expect, test } from "@playwright/test";
import type { Locator } from "@playwright/test";

test.skip(!process.env.E2E_STORAGE_STATE, "Requer uma sessão administrativa de teste.");

const sections = [
  { path: "regionais", entity: "Regional", field: "Nome da Regional *", detail: "Congregações pertencentes", readsDetail: true, readsEdit: false },
  { path: "congregacoes", entity: "Congregação", field: "Nome da Congregação *", detail: "Liderança e contato", readsDetail: true, readsEdit: true },
  { path: "cargos", entity: "Cargo", field: "Nome do Cargo *", detail: "Nome do Cargo", readsDetail: false, readsEdit: false },
];

async function modalGeometry(dialog: Locator) {
  return Promise.all([
    dialog.boundingBox(),
    dialog.getByRole("heading", { level: 2 }).boundingBox(),
    dialog.getByRole("button", { name: "Fechar modal" }).boundingBox(),
    dialog.getByRole("button").last().boundingBox(),
  ]);
}

for (const section of sections.filter(({ path }) => path !== "cargos")) {
  test(`abre o relatório de ${section.entity} no tamanho final com skeleton`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/estrutura-eclesiastica/${section.path}`);
    const button = page.getByRole("button", { name: "Relatório", exact: true });
    await expect(button).toBeVisible();
    const code = Promise.withResolvers<void>();
    await page.route("**/_next/static/chunks/*.js*", async route => { await code.promise; await route.continue(); });
    try {
      await button.click();
      const dialog = page.getByRole("dialog");
      const skeleton = dialog.getByRole("status", { name: "Carregando opções do relatório" });
      await expect(skeleton).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Baixar PDF" })).toBeDisabled();
      const initial = await modalGeometry(dialog);
      expect(initial[0]).toMatchObject({ width: 640, height: 700 });
      const frame = await dialog.elementHandle();
      const regional = section.path === "regionais";
      const pendingRows = skeleton.locator("fieldset > div");
      const rows = await pendingRows.evaluateAll(elements => elements.map(el => el.getBoundingClientRect().toJSON()));
      expect(rows).toHaveLength(regional ? 4 : 7);
      code.resolve();
      await expect(skeleton).toHaveCount(0);
      await expect(dialog.getByRole(regional ? "radio" : "checkbox")).toHaveCount(regional ? 2 : 5);
      await expect(dialog.getByRole("button", { name: "Baixar PDF" })).toBeEnabled();
      expect(await modalGeometry(dialog)).toEqual(initial);
      expect(await dialog.locator("fieldset > label").evaluateAll(elements => elements.map(el => el.getBoundingClientRect().toJSON()))).toEqual(rows);
      expect(await frame!.evaluate(el => el.isConnected)).toBe(true);
    } finally {
      code.resolve();
    }
  });

  for (const mode of ["details", "edit"] as const) {
    test(`mantém as dimensões no desktop ao carregar ${mode} de ${section.entity}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const path = `/estrutura-eclesiastica/${section.path}`;
      await page.goto(path);
      const action = page.getByRole("table").getByRole("button", { name: mode === "details" ? /^Ver detalhes de / : /^Editar / }).first();
      await expect(action).toBeVisible();
      const code = Promise.withResolvers<void>();
      const data = Promise.withResolvers<void>();
      await page.route("**/_next/static/chunks/*.js*", async route => { await code.promise; await route.continue(); });
      await page.route(`**${path}`, async route => {
        if (route.request().headers()["next-action"]) await data.promise;
        await route.continue();
      });
      const name = mode === "details" ? `Detalhes da ${section.entity}` : `Editar ${section.entity}`;
      const dialog = page.getByRole("dialog", { name, exact: true });
      const skeleton = dialog.getByRole("status", { name: "Carregando conteúdo" });
      try {
        await action.click();
        await expect(skeleton).toBeVisible();
        await expect(skeleton).toHaveAttribute("data-loading-phase", "code");
        const frame = await dialog.elementHandle();
        const initial = await modalGeometry(dialog);
        expect(initial[0]!.width).toBe(mode === "edit" && section.path === "regionais" ? 760 : 980);
        await dialog.screenshot({ path: testInfo.outputPath("carregando.png"), animations: "disabled" });
        code.resolve();
        if (mode === "details" || section.readsEdit) {
          await expect(skeleton).toHaveAttribute("data-loading-phase", "data");
          expect(await modalGeometry(dialog)).toEqual(initial);
        }
        data.resolve();
        await expect(skeleton).toHaveCount(0);
        if (mode === "details") {
          await expect(dialog.getByRole("heading", { name: section.detail, exact: true })).toBeVisible();
          await expect(dialog.getByText("Cadastrada em", { exact: true })).toHaveCount(0);
        } else {
          await expect(dialog.getByRole("textbox", { name: section.field, exact: true })).not.toHaveValue("");
        }
        expect(await modalGeometry(dialog)).toEqual(initial);
        expect(await frame!.evaluate(element => element.isConnected)).toBe(true);
        await dialog.screenshot({ path: testInfo.outputPath("preenchido.png"), animations: "disabled" });
      } finally {
        code.resolve();
        data.resolve();
      }
    });
  }
}

for (const section of sections) {
  test(`abre e reabre ficha e editor de ${section.entity} com as leituras necessárias`, async ({ page }) => {
    await page.goto(`/estrutura-eclesiastica/${section.path}`);
    const details = page.getByRole("button", { name: /^Ver detalhes de / }).first();
    await expect(details).toBeVisible();
    const name = (await details.getAttribute("aria-label"))!.slice("Ver detalhes de ".length);
    const edit = page.getByRole("button", { name: `Editar ${name}`, exact: true }).first();
    const dialog = page.getByRole("dialog");

    let reads = 0;
    page.on("request", (request) => {
      if (request.headers()["next-action"]) reads++;
    });
    for (let opening = 0; opening < 2; opening++) {
      const before = reads;
      await details.focus();
      await details.click();
      await expect(dialog.getByText(section.detail, { exact: true }).first()).toBeVisible();
      await expect(dialog).toContainText(name);
      expect(reads - before).toBe(Number(section.readsDetail));

      await dialog.getByRole("button", { name: `Editar ${section.entity}`, exact: true }).click();
      await expect(dialog.getByRole("textbox", { name: section.field, exact: true })).toHaveValue(name);
      expect(reads - before).toBe(Number(section.readsDetail));
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);

      const beforeEdit = reads;
      await edit.focus();
      await edit.click();
      await expect(dialog.getByRole("textbox", { name: section.field, exact: true })).toHaveValue(name);
      expect(reads - beforeEdit).toBe(Number(section.readsEdit));
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
    }
  });
}

test("fechar uma ficha pendente e abrir outra mantém a seleção mais recente", async ({ page }) => {
  const path = "/estrutura-eclesiastica/regionais";
  await page.goto(path);
  const rows = page.getByRole("table").getByRole("button", { name: /^Ver detalhes de / });
  const second = rows.nth(1);
  await expect(second).toBeVisible();
  const selected = (await second.getAttribute("aria-label"))!.slice("Ver detalhes de ".length);

  const gate = Promise.withResolvers<void>();
  const received = Promise.withResolvers<void>();
  let held = false;
  await page.route(`**${path}`, async (route) => {
    if (!held && route.request().headers()["next-action"]) {
      held = true;
      received.resolve();
      await gate.promise;
    }
    await route.continue();
  });

  try {
    await rows.first().click();
    await received.promise;
    await page.getByRole("dialog").getByRole("button", { name: "Fechar modal" }).click();
    await second.click();
  } finally {
    gate.resolve();
  }
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Congregações pertencentes", { exact: true })).toBeVisible();
  await expect(dialog.locator("dd").filter({ hasText: selected }).first()).toHaveText(selected);
});
