import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const fixturePath = process.env.E2E_MEMBER_REPORT_FIXTURE;
test.skip(!fixturePath || !process.env.E2E_STORAGE_STATE, "Requer sessões locais de member-reports-local.");

test("pagina a auditoria nos dois sentidos sem repetir registros simultâneos ou misturar igrejas", async ({ page, baseURL }) => {
  test.setTimeout(60_000);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  expect(new URL(url).hostname).toBe("127.0.0.1");
  expect(["localhost", "127.0.0.1"]).toContain(new URL(baseURL!).hostname);
  const { churches: [churchId, otherId] } = JSON.parse(readFileSync(fixturePath!, "utf8"));
  const admin = createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const action = randomUUID();
  const common = { church_id: churchId, action, module: "Teste", created_at: "2099-01-01T00:00:00.123456+00:00" };
  const rows = Array.from({ length: 101 }, () => randomUUID()).sort().reverse().map((id, index) => ({
    ...common, id, description: "Ação fictícia " + (index + 1), metadata: { private: "METADADO_NAO_EXIBIDO" },
  }));
  const nav = page.getByRole("navigation", { name: "Páginas de auditoria" });
  const table = page.getByRole("table", { name: "Registros de auditoria" });
  const descriptions = table.locator("tbody tr td:nth-child(4)");
  try {
    await admin.from("audit_logs").insert([
      ...rows, { ...common, id: randomUUID(), church_id: otherId, description: "Outra igreja", created_at: "2099-01-03T00:00:00Z" },
    ]).throwOnError();
    const response = await page.goto("/auditoria");
    expect(await response!.text()).not.toContain("METADADO_NAO_EXIBIDO");
    await expect(descriptions).toHaveText(rows.slice(0, 20).map(row => row.description));
    await expect(nav.getByRole("button", { name: "Anterior" })).toBeDisabled();
    await admin.from("audit_logs").insert({
      ...common, description: "Ação mais recente", created_at: "2099-01-02T00:00:00Z",
    }).throwOnError();

    for (let offset = 20; offset < 100; offset += 20) {
      await nav.getByRole("link", { name: "Próxima" }).click();
      await expect(descriptions).toHaveText(rows.slice(offset, offset + 20).map(row => row.description));
    }
    await nav.getByRole("link", { name: "Próxima" }).click();
    await expect(descriptions.first()).toHaveText("Ação fictícia 101");

    await page.setViewportSize({ width: 360, height: 780 });
    await nav.getByRole("link", { name: "Anterior" }).click();
    const cards = page.getByRole("main").getByRole("article");
    await expect(cards).toHaveCount(20);
    await expect(cards.first()).toContainText("Ação fictícia 81");
    await expect(cards.last()).toContainText("Ação fictícia 100");
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.reload();
    await expect(cards.first()).toContainText("Ação fictícia 81");
    await page.goto("/auditoria?antes=invalido");
    await expect(cards.first()).toContainText("Ação mais recente");
  } finally {
    await admin.from("audit_logs").delete().in("church_id", [churchId, otherId]).eq("action", action).throwOnError();
  }
});

test("rejeita uma sessão de congregação na página da auditoria", async ({ browser, baseURL }) => {
  expect(["localhost", "127.0.0.1"]).toContain(new URL(baseURL!).hostname);
  const { sessions } = JSON.parse(readFileSync(fixturePath!, "utf8"));
  const page = await browser.newPage({ baseURL, storageState: sessions.congregation });
  try {
    await page.goto("/auditoria");
    await expect(page).toHaveURL(/\/acesso-negado/);
  } finally {
    await page.close();
  }
});
