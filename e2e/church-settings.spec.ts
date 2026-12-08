import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

// The local fixture maps each access label below to a Playwright storageState file.
// The missing profile has both write permissions and a church without an active app_settings row.
const fixturePath = process.env.E2E_SETTINGS_FIXTURE;
const local = /^http:\/\/(?:localhost|127\.0\.0\.1):/.test(process.env.E2E_BASE_URL ?? "");
const sessions: Record<string, string> = local && fixturePath ? JSON.parse(readFileSync(fixturePath, "utf8")) : {};

for (const access of ["both", "institution", "preferences", "readonly", "missing"]) {
  test.describe(`Configurações com acesso ${access}`, () => {
    test.skip(!sessions[access], "Requer sessões fictícias da igreja de teste local.");
    test.use({ storageState: sessions[access] });
    test("oferece e persiste apenas as alterações disponíveis", async ({ page }) => {
      await page.goto("/configuracoes");
      const contact = page.getByRole("textbox", { name: access === "institution" ? "WhatsApp" : "Telefone", exact: true });
      const prefix = page.getByRole("textbox", { name: "Prefixo", exact: true });
      const save = page.getByRole("button", { name: "Salvar configurações" });
      if (access === "readonly") {
        await expect(contact).toBeDisabled();
        await expect(prefix).toBeDisabled();
        await expect(save).toHaveCount(0);
        return;
      }
      await expect(save).toBeDisabled();
      if (access === "missing") {
        const alert = page.getByRole("alert").filter({ hasText: "Não foi possível carregar as preferências" });
        await expect(alert).toBeVisible();
        await alert.getByRole("button", { name: "Tentar novamente" }).click();
        await expect(alert.getByRole("button", { name: "Tentar novamente" })).toBeEnabled();
        await expect(prefix).toHaveCount(0);
        await expect(page.getByRole("spinbutton", { name: "Quantidade de dígitos" })).toHaveCount(0);
      }
      const suffix = randomUUID().slice(0, 7);
      if (access === "preferences") await expect(contact).toBeDisabled();
      else await contact.fill(suffix);
      if (access === "institution") await expect(prefix).toBeDisabled();
      const displayName = page.getByRole("textbox", { name: "Nome de exibição" });
      if (access === "preferences") await displayName.fill(suffix);
      if (access === "both") await prefix.fill(suffix);
      await save.click();
      await expect(page.getByText("Configurações atualizadas com sucesso.")).toBeVisible();
      await page.reload();
      if (access !== "preferences") await expect(contact).toHaveValue(suffix);
      if (access === "preferences") await expect(displayName).toHaveValue(suffix);
      if (access === "both") await expect(prefix).toHaveValue(suffix.toUpperCase());
    });
  });
}
