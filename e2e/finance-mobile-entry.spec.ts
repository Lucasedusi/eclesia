import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

// Keep simulated network failures routable; the PWA suite covers the real worker.
test.use({ serviceWorkers: "block" });

test.beforeEach(() => {
  test.skip(
    !process.env.E2E_STORAGE_STATE || !process.env.E2E_FINANCE_FIXTURE,
    "Requires authenticated local financial fixture",
  );
});

function fixture(): {
  unitId: string;
  boxes: Record<string, { cash: string }>;
  offeringId: string;
  titheId: string;
  classificationId: string;
} {
  return JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
}

for (const width of [320, 393, 430]) {
  test(`entry drawer remains usable at ${width}px`, async ({ page }) => {
    const f = fixture();
    await page.setViewportSize({ width, height: 700 });
    await page.goto(`/financeiro/lancamentos?unidade=${f.unitId}&mes=2026-10`);
    await page.getByRole("button", { name: "Entrada", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Nova entrada" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Nome para busca", { exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: /Ler credencial/ })).toHaveCount(0);
    await expect(dialog.locator('option[value="CREDENTIAL"]')).toHaveCount(0);
    await expect(dialog.getByLabel("Observações", { exact: true })).toHaveCount(0);
    await expect(dialog.getByLabel("Referência do pagamento", { exact: true })).toHaveCount(0);
    await expect.poll(async () => (await dialog.boundingBox())!.width).toBeGreaterThanOrEqual(width - 2);
    const next = dialog.getByRole("button", { name: "Continuar", exact: true });
    await expect(dialog.getByRole("button", { name: /Salvar/ })).toHaveCount(0);
    await expect(dialog.getByLabel("Valor (R$)")).toBeHidden();
    await next.click();
    await expect(dialog.getByLabel("Nome para busca")).toBeFocused();
    await dialog.getByRole("combobox", { name: /Identificação/ }).selectOption("COLLECTIVE");
    await next.click();
    await dialog.getByLabel("Caixa ou conta").selectOption(f.boxes[f.unitId].cash);
    await next.click();
    await dialog.getByLabel("Valor (R$)").fill("1234");
    await expect(dialog.getByLabel("Valor (R$)")).toHaveValue("12,34");
    await dialog.getByRole("button", { name: "Conferir", exact: true }).click();
    await expect(dialog.getByLabel("Categoria", { exact: true })).toBeFocused();
    await expect(dialog.getByRole("alert")).toContainText("categoria");
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width + 1);
    await page.setViewportSize({ width, height: 420 });
    await dialog.getByLabel("Valor (R$)").focus();
    await expect(dialog.getByLabel("Valor (R$)")).toBeFocused();
  });
}

test("uncertain mobile save preserves the filled form", async ({ page }) => {
  const f = fixture();
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto(`/financeiro/lancamentos?unidade=${f.unitId}&mes=2026-10`);
  await page.getByRole("button", { name: "Entrada", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Nova entrada" });
  await dialog.getByRole("combobox", { name: "Identificação" }).selectOption("UNREGISTERED");
  await dialog.getByRole("textbox", { name: "Nome da pessoa" }).fill("Pessoa sem rede");
  const next = dialog.getByRole("button", { name: "Continuar", exact: true });
  await next.click();
  await dialog.getByRole("combobox", { name: "Caixa ou conta" }).selectOption(f.boxes[f.unitId].cash);
  await next.click();
  await dialog.getByRole("combobox", { name: "Categoria" }).selectOption(f.offeringId);
  await dialog.getByLabel("Valor (R$)").fill("1234");
  await dialog.getByRole("button", { name: "Conferir", exact: true }).click();
  await page.route(page.url(), async (route) => {
    await route.fetch();
    await route.abort("connectionfailed");
  }, { times: 1 });
  await dialog.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog.getByText("Pessoa sem rede", { exact: true })).toBeVisible();
  await expect(dialog.getByLabel("Valor (R$)")).toHaveValue("12,34");
  await expect(dialog.getByText("O preenchimento está preservado.", { exact: false })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Editar identificação" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Verificar lançamento" }).click();
  await expect(page.getByText("Lançamento confirmado.")).toBeVisible();
});

test("manual steps stay local, Back preserves data and review edits return directly", async ({ page }) => {
  const f = fixture();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/financeiro/lancamentos?unidade=${f.unitId}&mes=2026-12`);
  await page.getByRole("button", { name: "Entrada", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Nova entrada" });
  const button = (name: string) => dialog.getByRole("button", { name, exact: true });
  await expect(dialog.getByText("Etapa 1 de 4")).toBeVisible();
  const actions: string[] = [];
  page.on("request", r => { if (r.headers()["next-action"]) actions.push(r.method()); });
  await dialog.getByRole("combobox", { name: /Identificação/ }).selectOption("UNREGISTERED");
  const person = dialog.getByLabel("Nome da pessoa");
  await person.fill("Pessoa de teste");
  await person.press("Enter");
  await expect(dialog.getByText("Etapa 1 de 4")).toBeVisible();
  await button("Continuar").click();
  await button("Continuar").click();
  await expect(dialog.getByLabel("Caixa ou conta", { exact: true })).toBeFocused();
  await expect(dialog.getByLabel("Caixa ou conta", { exact: true })).toHaveAccessibleDescription(/Selecione o caixa/);
  await dialog.getByLabel("Caixa ou conta", { exact: true }).selectOption(f.boxes[f.unitId].cash);
  await page.goBack();
  await expect(person).toHaveValue("Pessoa de teste");
  await expect(person).toBeVisible();
  await button("Continuar").click();
  await button("Continuar").click();
  const amount = dialog.getByLabel("Valor (R$)");
  await amount.fill("501");
  await dialog.getByLabel("Categoria", { exact: true }).selectOption(f.offeringId);
  await dialog.getByText(/Documento, descrição e anexos/).click();
  await dialog.getByLabel("Descrição", { exact: true }).fill("Descrição temporária");
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(amount).toHaveValue("5,01");
  await page.setViewportSize({ width: 390, height: 844 });
  await button("Conferir").click();
  await expect(dialog.getByText("Etapa 4 de 4")).toBeVisible();
  await expect(dialog.getByText("Descrição temporária", { exact: true })).toBeVisible();
  await button("Editar identificação").click();
  await person.fill("Outra pessoa");
  await button("Voltar à conferência").click();
  await expect(dialog.getByText("Outra pessoa", { exact: true })).toBeVisible();
  await button("Editar recebimento").click();
  await dialog.getByLabel("Data", { exact: true }).fill("2026-12-04");
  await button("Voltar à conferência").click();
  await expect(dialog.getByText("04/12/2026", { exact: true })).toBeVisible();
  await button("Editar dados da entrada").click();
  await expect(amount).toHaveValue("5,01");
  await button("Voltar à conferência").click();
  expect(actions).toHaveLength(0);
  await button("Salvar").press("Enter");
  await expect(dialog.getByText("Lançamento confirmado.")).toBeVisible();
  expect(actions).toHaveLength(1);
  await expect(dialog.getByText("Etapa 1 de 4")).toBeVisible();
  await expect(button("Manter e informar valor")).toBeHidden();
  await dialog.getByRole("combobox", { name: /Identificação/ }).selectOption("COLLECTIVE");
  await expect(dialog.getByText("Lançamento confirmado.")).toBeHidden();
  await expect(dialog.getByRole("button", { name: "Imprimir", exact: true })).toBeHidden();
  await expect(button("Compartilhar")).toBeHidden();
  await expect(dialog.getByText("Recebimento anterior")).toHaveCount(0);
  await expect(button("Manter e informar valor")).toHaveCount(0);
  await button("Continuar").click();
  await expect(dialog.getByText("Etapa 2 de 4")).toBeVisible();
  await expect(dialog.getByLabel("Caixa ou conta", { exact: true })).toHaveValue(f.boxes[f.unitId].cash);
  await button("Continuar").click();
  await expect(amount).toBeVisible();
  await expect(amount).toHaveValue("");
  await expect(dialog.getByLabel("Categoria", { exact: true })).toHaveValue(f.offeringId);
  await expect(dialog.getByLabel("Descrição da contribuição")).toHaveValue("");
  await button("Voltar").click();
  await expect(dialog.getByLabel("Data", { exact: true })).toHaveValue("04/12/2026");
  expect(actions).toHaveLength(1);
});

test("a second tap on Conferir cannot confirm the transaction underneath", async ({ page }) => {
  const f = fixture();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/financeiro/lancamentos?unidade=${f.unitId}&mes=2026-12`);
  await page.getByRole("button", { name: "Entrada", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Nova entrada" });
  const next = dialog.getByRole("button", { name: "Continuar", exact: true });
  await dialog.getByRole("combobox", { name: /Identificação/ }).selectOption("COLLECTIVE");
  await next.click();
  await dialog.getByLabel("Caixa ou conta").selectOption(f.boxes[f.unitId].cash);
  await next.click();
  await dialog.getByLabel("Categoria", { exact: true }).selectOption(f.offeringId);
  await dialog.getByLabel("Valor (R$)").fill("1324");
  const check = (await dialog.getByRole("button", { name: "Conferir", exact: true }).boundingBox())!;
  let sent = 0;
  page.on("request", r => { if (r.headers()["next-action"]) sent++; });
  await page.mouse.dblclick(check.x + check.width / 2, check.y + check.height / 2, { delay: 40 });
  await expect(dialog.getByText("Etapa 4 de 4")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Salvar", exact: true })).toBeEnabled();
  expect(sent).toBe(0);
});

test("a mobile attachment survives review and cannot silently disappear during a failed upload", async ({ page }) => {
  const f = fixture();
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto(`/financeiro/lancamentos?unidade=${f.unitId}&mes=2026-12&novo=entrada`);
  const dialog = page.getByRole("dialog", { name: "Nova entrada" });
  const button = (name: string) => dialog.getByRole("button", { name, exact: true });
  await expect(dialog.getByText("Etapa 1 de 4")).toBeVisible();
  await dialog.getByRole("combobox", { name: /Identificação/ }).selectOption("UNREGISTERED");
  await dialog.getByLabel("Nome da pessoa").fill("Exemplo");
  await button("Continuar").click();
  await dialog.getByLabel("Caixa ou conta").selectOption(f.boxes[f.unitId].cash);
  await button("Continuar").click();
  await dialog.getByLabel("Categoria", { exact: true }).selectOption(f.offeringId);
  await dialog.getByLabel("Valor (R$)").fill("1234");
  await dialog.locator("summary").click();
  await page.route("**/storage/v1/object/upload/sign/**", route => route.abort(), { times: 1 });
  await dialog.locator("input[type=file]").setInputFiles({
    name: "exemplo.pdf", mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF"),
  });
  await expect(dialog.getByText(/envio não confirmado/)).toBeVisible();
  await expect(button("Conferir")).toBeDisabled();
  await button("Tentar novamente").click();
  await expect(dialog.getByText("exemplo.pdf", { exact: true })).toBeVisible();
  await button("Conferir").click();
  await expect(dialog.getByText("Anexos · 1")).toBeVisible();
  await button("Editar dados da entrada").click();
  await expect(dialog.getByText("exemplo.pdf", { exact: true })).toBeVisible();
  await button("Remover").click();
  await expect(dialog.getByText("exemplo.pdf", { exact: true })).toHaveCount(0);
});

test("identity changes require a fresh tithe classification and Back never saves", async ({ page }) => {
  const f = fixture();
  await page.setViewportSize({ width: 390, height: 790 });
  await page.goto(`/financeiro/lancamentos?unidade=${f.unitId}&mes=2026-12`);
  await page.getByRole("button", { name: "Entrada", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Nova entrada" });
  const button = (name: string) => dialog.getByRole("button", { name, exact: true });
  const name = dialog.getByLabel("Nome da pessoa");
  await dialog.getByRole("combobox", { name: /Identificação/ }).selectOption("UNREGISTERED");
  await name.fill("Exemplo A");
  page.once("dialog", prompt => prompt.dismiss());
  await page.goBack();
  await expect(name).toHaveValue("Exemplo A");
  await button("Continuar").click();
  const date = dialog.getByLabel("Data", { exact: true });
  await date.fill("31/02/2026");
  await button("Continuar").click();
  await expect(date).toBeFocused();
  await date.fill("10/12/2026");
  await dialog.getByLabel("Mês de referência", { exact: true }).fill("11/2026");
  await dialog.getByLabel("Caixa ou conta").selectOption(f.boxes[f.unitId].cash);
  await button("Continuar").click();
  await dialog.getByLabel("Categoria", { exact: true }).selectOption(f.titheId);
  await dialog.getByLabel("Valor (R$)").fill("100");
  const classification = dialog.getByLabel("Classificação do dízimo");
  await classification.selectOption(f.classificationId);
  await button("Conferir").click();
  await expect(dialog.getByText(/Ref\. 11\/2026/)).toBeVisible();
  await button("Editar identificação").click();
  await name.fill("Exemplo B");
  await button("Voltar à conferência").click();
  await expect(classification).toBeFocused();
  await expect(classification).toHaveValue("");
  await classification.selectOption(f.classificationId);
  await button("Voltar à conferência").click();
  await expect(dialog.getByText("Exemplo B", { exact: true })).toBeVisible();
  await page.goBack();
  await expect(dialog.getByLabel("Valor (R$)")).toBeVisible();
  page.once("dialog", prompt => prompt.accept());
  await button("Fechar modal").click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Lançamento confirmado.")).toHaveCount(0);
});
