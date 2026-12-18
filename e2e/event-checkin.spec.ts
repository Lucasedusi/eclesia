import { expect, test } from "@playwright/test";

// Synthetic mixed event with 32 homonyms, the last numbered CINCO-1001.
const eventId = process.env.E2E_EVENT_CHECKIN_ID;
test.skip(!eventId || !process.env.E2E_STORAGE_STATE, "Requer evento e sessão fictícios de portaria.");

test.beforeEach(async ({ page, baseURL }) => {
  if (!baseURL || !["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname)) {
    throw new Error("A portaria de teste exige laboratório local.");
  }
  await page.goto(`/eventos/${eventId}/check-in`);
  await expect(page.getByRole("heading", { name: "Busca manual" })).toBeVisible();
});

test("pagina homônimos e volta à primeira página ao buscar pelo número", async ({ page }) => {
  const field = page.getByPlaceholder("Digite para localizar");
  await field.fill("Homônimo");
  const names = page.getByText("Homônimo", { exact: true });
  await expect(names).toHaveCount(30);
  await page.getByRole("button", { name: "Próxima", exact: true }).click();
  await expect(names).toHaveCount(2);
  await field.fill("CINCO-1001");
  await expect(page.getByText(/CINCO-1001 ·/)).toBeVisible();
  await expect(names).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Anterior", exact: true })).toHaveCount(0);
});

test("descarta a busca antiga e exclui quem já entrou", async ({ page }) => {
  const field = page.getByPlaceholder("Digite para localizar");
  const sent = page.waitForRequest(request => request.method() === "POST" && !!request.headers()["next-action"]);
  await field.fill("Homônimo");
  await sent;
  await field.fill("CINCO-0001");
  await expect(page.getByText(/Nenhuma inscrição confirmada/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirmar", exact: true })).toHaveCount(0);
  await field.fill("CINCO-1001");
  await expect(page.getByRole("button", { name: "Confirmar", exact: true })).toHaveCount(1);
});

test("mostra o total do evento e filtra também as linhas fora da página atual", async ({ page }) => {
  await page.goto(`/eventos/${eventId}`);
  await page.getByRole("button", { name: "Inscrições", exact: true }).click();
  await expect(page.getByText("1001 de 1001 inscrições", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Próxima", exact: true }).click();
  await expect(page.getByText("Página 2 de 21", { exact: true })).toBeVisible();
  await page.getByRole("textbox").first().fill("Homônimo");
  await expect(page.getByText("32 de 1001 inscrições", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Próxima", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Caravanas", exact: true }).click();
  await expect(page.getByText("1001 de 1001 caravanas", { exact: true })).toBeVisible();
  await expect(page.getByText("Página 1 de 21", { exact: true })).toBeVisible();
});
