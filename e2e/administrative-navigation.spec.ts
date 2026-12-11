import { expect, test } from "@playwright/test";

test.skip(!process.env.E2E_STORAGE_STATE || process.env.VERCEL_TARGET_ENV !== "staging",
  "Requer administrador de teste e build com telemetria de staging.");

test("mede a entrada e cada destino administrativo depois do conteúdo principal", async ({ page, context, baseURL }) => {
  // Em loopback, reproduz a decisão do gateway com um cookie fictício e HttpOnly.
  if (baseURL && ["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname)) {
    const path = "/api/telemetry/web-vitals";
    await context.addCookies([{ name: "e2e_staging_gate", value: "ok", domain: new URL(baseURL).hostname, path, httpOnly: true }]);
    await page.route(`**${path}`, async route => {
      const cookies = await route.request().headerValue("cookie");
      if (!cookies?.split(/;\s*/).includes("e2e_staging_gate=ok")) {
        await route.fulfill({ status: 302, headers: { location: "/login" } });
        return;
      }
      await route.continue();
    });
  }
  const samples: { name: string; screen: string; durationMs: number }[] = [];
  page.on("response", response => {
    const request = response.request();
    if (new URL(request.url()).pathname !== "/api/telemetry/web-vitals") return;
    const metric = request.postDataJSON();
    if (["entry.ready","navigation.ready"].includes(metric?.name) && response.status() === 204) samples.push(metric);
  });
  await page.goto("/");
  await expect(page.locator("main .church-dashboard-grid")).toBeVisible();
  await expect(page.getByRole("region", { name: "Aniversariantes", exact: true })).toBeVisible();
  await expect.poll(() => samples.map(s => s.screen)).toEqual(["dashboard"]);
  const screens = [
    ["Membros","members"], ["Organização","regions"], ["Congregações","congregations"], ["Cargos","positions"],
    ["Usuários","users"], ["Eventos","events"], ["Documentos","documents"], ["Auditoria","audit"],
    ["Configurações","settings"], ["Dashboard","dashboard"],
  ];
  for (const [label,screen] of screens) {
    await page.getByRole("link", { name: label, exact: true }).filter({ visible: true }).first().click();
    await expect.poll(() => samples.at(-1)?.screen, { message: label }).toBe(screen);
  }
  expect(samples.map(s => s.name)).toEqual(["entry.ready", ...screens.map(() => "navigation.ready")]);
  for (const metric of samples) {
    expect(Object.keys(metric).sort()).toEqual(["durationMs","name","screen"]);
    expect(metric.durationMs).toBeGreaterThan(0);
  }
  console.log("[navigation-samples]", JSON.stringify(samples));
});

test("o menu inferior mede Membros e o retorno à Visão Geral", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const screens: string[] = [];
  page.on("response", response => {
    const request = response.request();
    if (new URL(request.url()).pathname !== "/api/telemetry/web-vitals") return;
    const metric = request.postDataJSON();
    if (metric?.name === "navigation.ready" && response.status() === 204) screens.push(metric.screen);
  });
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Navegação inferior" });
  await menu.getByRole("link", { name: "Membros" }).click();
  await expect.poll(() => screens).toEqual(["members"]);
  await menu.getByRole("link", { name: "Visão Geral" }).click();
  await expect.poll(() => screens).toEqual(["members", "dashboard"]);
});
