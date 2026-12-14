import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
test("admin creates categories and classifications", async ({ page }) => {
  test.skip(
    !process.env.E2E_FINANCE_FIXTURE,
    "Local financial fixture required",
  );
  await page.goto("/financeiro/configuracoes");
  await page.getByRole("button", { name: "Categorias", exact: true }).click();
  await page.getByRole("button", { name: "Novo cadastro" }).click();
  const name = `Doação teste ${Date.now()}`;
  await page.getByLabel("Nome", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Salvar cadastro" }).click();
  await expect(page.getByText(name, { exact: true })).toBeVisible();
  await page.getByRole("searchbox").fill(name.replace("Doação", "doacao"));
  await expect(page.getByRole("button", { name: /^Editar / })).toHaveCount(1);
  await page.getByRole("combobox", { name: "Situação", exact: true }).selectOption("INACTIVE");
  await expect(page.getByText("Nenhuma categoria corresponde aos filtros.")).toBeVisible();
  await page.getByRole("button", { name: "Limpar busca" }).click();
  await expect(page.getByRole("combobox", { name: "Situação", exact: true })).toHaveValue("INACTIVE");
  await page.getByRole("combobox", { name: "Situação", exact: true }).selectOption("ALL");
  await expect(page.getByRole("button", { name: `Editar ${name}` })).toBeVisible();
  await page
    .getByRole("button", { name: "Classificações", exact: true })
    .click();
  await page.getByRole("button", { name: "Novo cadastro" }).click();
  await page
    .getByLabel("Nome", { exact: true })
    .fill(`Diácono teste ${Date.now()}`);
  await page.getByRole("button", { name: "Salvar cadastro" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("admin assigns an operational congregation within church scope", async ({
  page,
}) => {
  test.skip(!process.env.E2E_FINANCE_FIXTURE, "Local fixture required");
  await page.goto("/financeiro/configuracoes");
  await expect(page.getByRole("button", { name: "Operadores", exact: true })).toHaveCount(0);
  await page.goto("/usuarios");
  const access = page.locator("article").filter({ hasText: "Tesoureiro" }).filter({ hasText: "Toda a igreja" }).filter({ has: page.getByRole("button", { name: "Editar acesso" }) });
  await access.getByRole("button", { name: "Editar acesso" }).click();
  const notes = access.getByLabel("Observação administrativa");
  await notes.fill("Rascunho local");
  const unit = access.getByRole("combobox", { name: "Congregação de operação", exact: true });
  await expect(unit).toBeVisible();
  await expect(notes).toHaveValue("Rascunho local");
  // Match the whole active directory, including the no-assignment option.
  const { createServerClient } = await import("@supabase/ssr");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  expect(new URL(url).hostname).toBe("127.0.0.1");
  const fixture = JSON.parse(readFileSync(process.env.E2E_FINANCE_FIXTURE!, "utf8"));
  const client = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: { getAll: () => JSON.parse(readFileSync(process.env.E2E_STORAGE_STATE!, "utf8")).cookies, setAll: () => {} },
  });
  const { data, error } = await client.rpc("list_finance_units", { p_church_id: fixture.churchId });
  expect(error).toBeNull();
  const ids = data.map((u: { id: string }) => u.id);
  expect(ids).toEqual(expect.arrayContaining([fixture.unitId, fixture.headquartersId]));
  expect(await unit.locator("option").evaluateAll(options =>
    options.map(o => (o as HTMLOptionElement).value).sort())).toEqual(["", ...ids].sort());
  const originalOperation = await unit.inputValue();
  try {
    await unit.selectOption({ label: "Unit A" });
    await access.getByRole("button", { name: "Salvar operação financeira", exact: true }).click();
    await expect(access.getByRole("status")).toContainText("Congregação de operação atualizada.");
    await page.reload();
    await access.getByRole("button", { name: "Editar acesso" }).click();
    await expect(unit.locator("option:checked")).toHaveText("Unit A");
    await access.getByRole("combobox", { name: "Escopo", exact: true }).selectOption("CONGREGATION");
    await expect(unit).toBeDisabled();
    await expect(access.getByRole("button", { name: "Salvar operação financeira" })).toBeDisabled();
  } finally {
    await page.reload();
    await access.getByRole("button", { name: "Editar acesso" }).click();
    await unit.selectOption(originalOperation);
    await access.getByRole("button", { name: "Salvar operação financeira", exact: true }).click();
    await expect(access.getByRole("status")).toContainText("Congregação de operação atualizada.");
    await page.reload();
    await access.getByRole("button", { name: "Editar acesso" }).click();
    await expect(unit).toHaveValue(originalOperation);
  }
});

test("category mapping for informative reports persists independently of its name", async ({ page }) => {
  test.skip(!process.env.E2E_FINANCE_FIXTURE, "Local financial fixture required");
  const name = `Repasse configurado ${Date.now()}`;
  await page.goto("/financeiro/configuracoes");
  await page.getByRole("button", { name: "Categorias", exact: true }).click();
  await page.getByRole("button", { name: "Novo cadastro" }).click();
  await page.getByLabel("Nome", { exact: true }).fill(name);
  await page.getByRole("combobox", { name: "Natureza", exact: true }).selectOption("BOTH");
  await page.getByRole("combobox", { name: "Uso nos informativos", exact: true }).selectOption("TRANSFER");
  await page.getByRole("button", { name: "Salvar cadastro" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: `Editar ${name}`, exact: true }).click();
  await expect(page.getByRole("combobox", { name: "Uso nos informativos", exact: true })).toHaveValue("TRANSFER");
  await page.getByLabel("Nome", { exact: true }).fill(`${name} renomeado`);
  await page.getByRole("button", { name: "Salvar cadastro" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: "Categorias", exact: true }).click();
  await page.getByRole("button", { name: `Editar ${name} renomeado`, exact: true }).click();
  await expect(page.getByRole("combobox", { name: "Uso nos informativos", exact: true })).toHaveValue("TRANSFER");
  await page.screenshot({ path: "tmp/reports/category-informative-role.png", fullPage: true, animations: "disabled" });
});
