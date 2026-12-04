import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

test("revogar o cadastro com o formulário aberto impede a gravação", async ({ browser, baseURL }) => {
  const api = process.env.E2E_AUTH_LOCAL_SUPABASE;
  const adminKey = process.env.SUPABASE_SECRET_KEY;
  const fixturePath = process.env.E2E_MEMBER_REPORT_FIXTURE;
  test.skip(!api || !adminKey || !fixturePath || process.env.E2E_MEMBER_SAVE_FIXTURE !== "1",
    "Requer a igreja fictícia e o Supabase local.");
  if (!api || !adminKey || !fixturePath || !baseURL) return;
  expect(new URL(api).hostname).toBe("127.0.0.1");
  expect(["localhost", "127.0.0.1"]).toContain(new URL(baseURL).hostname);

  const fixture = JSON.parse(await readFile(fixturePath, "utf8"));
  const access = fixture.users.find((user: { name: string }) => user.name === "limited").access;
  const page = await browser.newPage({ storageState: fixture.sessions.limited });
  const admin = createClient(api, adminKey, { auth: { persistSession: false } });
  const name = `Teste de revogação ${randomUUID()}`;
  const overrideId = randomUUID();
  try {
    await page.goto("/membros/novo");
    await page.getByRole("textbox", { name: "Nome completo *", exact: true }).fill(name);
    await page.getByRole("button", { name: /Etapa 4: Vínculo/ }).click();
    await page.locator("#congregation_id").selectOption({ label: "Congregação de Teste 1" });
    await page.getByRole("button", { name: /Etapa 6:/ }).click();

    const { data: permission } = await admin.from("permissions").select("id").eq("key", "members.create").single().throwOnError();
    await admin.from("user_permission_overrides").insert({
      id: overrideId, permission_id: permission.id, access_id: access, effect: "DENY",
    }).throwOnError();
    await page.getByRole("button", { name: "Salvar cadastro" }).click();
    await expect(page).toHaveURL(/\/acesso-negado$/);
    const { count } = await admin.from("members").select("id", { count: "exact", head: true })
      .eq("church_id", fixture.churches[0]).eq("full_name", name).throwOnError();
    expect(count).toBe(0);
    await page.goto("/membros/novo");
    await expect(page).toHaveURL(/\/acesso-negado$/);
  } finally {
    await page.close();
    await admin.from("user_permission_overrides").delete().eq("access_id", access).eq("id", overrideId).throwOnError();
  }
});
