import path from "node:path";
import { expect, test } from "@playwright/test";

const fixture = process.env.E2E_REPORT_FIXTURE;
test.skip(!fixture || !process.env.E2E_REPORT_REGION_NAME, "Requer as duas regionais e a sessão administrativa do harness local.");
if (fixture) test.use({ storageState: path.join(path.dirname(fixture), "admin-session.json") });

test("salvar atualiza a linha, os vínculos e os totais das Regionais", async ({ page }) => {
  const origin = process.env.E2E_REPORT_REGION_NAME!;
  const destination = "Regional de Teste 23";
  const renamed = destination + " atualizada";
  const congregation = "Congregação de Teste 23";
  const dialog = page.getByRole("dialog");
  const tabs = page.getByRole("navigation", { name: "Seções da estrutura eclesiástica" });
  const table = page.getByRole("table");

  async function find(section: string, name: string) {
    await tabs.getByRole("link", { name: section, exact: true }).click();
    await page.getByRole("textbox", { name: "Buscar em " + section }).fill(name);
    return table.getByRole("row").filter({ has: page.getByRole("button", { name: "Editar " + name, exact: true }) });
  }
  async function count(region: string) {
    const row = await find("Regionais", region);
    return parseInt(await row.getByRole("cell").nth(2).innerText(), 10);
  }
  async function move(region: string) {
    const row = await find("Congregações", congregation);
    await row.getByRole("button", { name: "Editar " + congregation, exact: true }).click();
    await dialog.getByRole("combobox", { name: "Regional *", exact: true }).click();
    await page.getByRole("listbox", { name: "Regional *" }).getByRole("option", { name: region, exact: true }).click();
    for (let step = 0; step < 3; step++) await dialog.getByRole("button", { name: "Continuar", exact: true }).click();
    await dialog.getByRole("button", { name: "Salvar Congregação" }).click();
    await expect(row.getByRole("cell").first()).toContainText(region);
    await expect(dialog).toHaveCount(0);
  }
  async function rename(from: string, to: string) {
    const row = await find("Regionais", from);
    await row.getByRole("button", { name: "Editar " + from, exact: true }).click();
    await dialog.getByRole("textbox", { name: "Nome da Regional *" }).fill(to);
    await dialog.getByRole("button", { name: "Salvar Regional" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(await find("Regionais", to)).toBeVisible();
  }

  await page.goto("/estrutura-eclesiastica/regionais");
  const beforeOrigin = await count(origin);
  const beforeDestination = await count(destination);
  await move(destination);
  expect(await count(origin)).toBe(beforeOrigin - 1);
  expect(await count(destination)).toBe(beforeDestination + 1);
  await rename(destination, renamed);
  const linked = await find("Congregações", congregation);
  await expect(linked.getByRole("cell").first()).toContainText(renamed);
  await move(origin);
  expect(await count(origin)).toBe(beforeOrigin);
  expect(await count(renamed)).toBe(beforeDestination);
  await rename(renamed, destination);
});
