import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const path = process.env.E2E_MEMBER_REPORT_FIXTURE;
const fixture = path ? JSON.parse(readFileSync(path, "utf8")) : null;
test.skip(!process.env.E2E_STORAGE_STATE || !fixture?.otherBirthdayMonth, "Requer sessões locais de member-reports-local.mjs setup --birthdays.");

for (const width of [390, 1440]) {
  test(`cabeçalho sem sino ou consulta extra de aniversariantes em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const notices: string[] = [];
    page.on("request", request => {
      const path = new URL(request.url()).pathname;
      if (path === "/api/members/birthdays/today") notices.push(path);
    });
    for (const url of ["/", "/membros/aniversariantes"]) {
      await page.goto(url);
      const header = page.getByRole("banner");
      await expect(header.getByLabel(/^Notificações/)).toHaveCount(0);
      const profile = header.getByLabel("Menu do perfil", { exact: true });
      await profile.click();
      await expect(header.locator("details[open]")).toHaveCount(1);
      await page.keyboard.press("Escape");
      await expect(profile).toBeFocused();
      await expect(header.locator("details[open]")).toHaveCount(0);
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    }
    expect(notices).toEqual([]);
  });
}

test("a prévia respeita o acesso selecionado e não envia contatos ao leitor", async ({ browser, baseURL }) => {
  const viewer = await browser.newContext({ baseURL, storageState: fixture.sessions.viewer });
  try {
    const url = "/api/members/birthdays/today?view=list";
    const response = await viewer.request.get(url);
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-store");
    const { items } = await response.json();
    expect(items).toHaveLength(2);
    for (const item of items) expect(item.whatsapp).toBeNull();
    const mismatch = await viewer.request.get(url, { headers: { "X-Eklesias-Access": "outro-acesso" } });
    expect(mismatch.status()).toBe(403);
    expect(await mismatch.text()).toBe("");
  } finally { await viewer.close(); }
});
