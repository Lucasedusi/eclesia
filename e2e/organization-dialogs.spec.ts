import { expect, test } from "@playwright/test";

test.skip(!process.env.E2E_STORAGE_STATE, "Requer uma sessão administrativa de teste.");

const sections = [
  { path: "regionais", entity: "Regional", field: "Nome da Regional *", detail: "Congregações pertencentes", readsDetail: true, readsEdit: false },
  { path: "congregacoes", entity: "Congregação", field: "Nome da Congregação *", detail: "Liderança e contato", readsDetail: true, readsEdit: true },
  { path: "cargos", entity: "Cargo", field: "Nome do Cargo *", detail: "Nome do Cargo", readsDetail: false, readsEdit: false },
];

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
