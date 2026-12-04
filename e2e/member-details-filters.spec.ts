import { expect, test } from "@playwright/test";
import { rm, writeFile } from "node:fs/promises";

test("exibe os dados da ficha enquanto os filtros estão pendentes e libera os cargos quando chegam", async ({ page, baseURL }) => {
  const gate = process.env.E2E_MEMBER_FILTER_GATE;
  test.skip(!gate || !baseURL || !["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname) ||
    !process.env.E2E_MEMBER_REPORT_FIXTURE || !process.env.E2E_STORAGE_STATE, "Requer a sessão fictícia e o controle de filtros do servidor local.");
  if (!gate) return;

  await writeFile(gate, "", { flag: "wx" });
  const editor = page.getByRole("dialog", { name: "Editar Cargo", exact: true });
  try {
    await page.goto("/membros", { waitUntil: "commit" });
    const eye = page.getByRole("row").filter({ hasText: "Ana de Teste" }).getByRole("button", { name: "Ver ficha", exact: true });
    await eye.click();
    const details = page.getByRole("dialog", { name: "Ficha do membro", exact: true });
    await expect(details.getByText("Professora", { exact: true })).toBeVisible();
    await details.locator("details summary").click();
    await details.getByRole("button", { name: "Editar Cargo", exact: true }).click();
    await expect(editor.getByRole("status")).toHaveText("Carregando cargos…");
    await expect(editor.getByRole("button", { name: "Salvar Cargo" })).toHaveCount(0);
  } finally {
    await rm(gate, { force: true });
  }
  await expect(editor.getByRole("combobox").locator("option:checked")).toHaveText("Diácono");
  await expect(editor.getByRole("button", { name: "Salvar Cargo" })).toBeEnabled();
});
