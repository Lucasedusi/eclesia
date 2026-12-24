import { once } from "node:events";
import { createServer, request } from "node:http";
import { expect, test as base } from "@playwright/test";

const metrics = "/api/telemetry/web-vitals";

// WebKit can omit Cookie from intercepted request headers. Check the actual
// HTTP request on loopback and let the browser handle the redirect itself.
const test = base.extend<{ entryUrl: string }>({
  entryUrl: async ({ context, baseURL }, run) => {
    const target = baseURL && new URL(baseURL);
    if (!target || target.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(target.hostname)) {
      await run("/");
      return;
    }
    const gate = createServer((incoming, outgoing) => {
      if (incoming.url?.split("?")[0] === metrics &&
          !incoming.headers.cookie?.split(/;\s*/).includes("e2e_staging_gate=ok")) {
        incoming.resume();
        outgoing.writeHead(302, { location: "/login" }).end();
        return;
      }
      const upstream = request({
        hostname: target.hostname, port: target.port || 80, path: incoming.url,
        method: incoming.method, headers: incoming.headers,
      }, response => {
        outgoing.writeHead(response.statusCode ?? 502, response.headers);
        response.pipe(outgoing);
      });
      upstream.on("error", () => outgoing.destroy());
      outgoing.on("close", () => upstream.destroy());
      incoming.pipe(upstream);
    });
    gate.listen(0, target.hostname);
    await once(gate, "listening");
    try {
      const address = gate.address();
      if (!address || typeof address === "string") throw new Error("Gateway de teste indisponível.");
      const url = new URL(target);
      url.port = String(address.port);
      const denied = await fetch(new URL(metrics, url), { method: "POST", redirect: "manual" });
      expect(denied.status).toBe(302);
      await context.addCookies([{ name: "e2e_staging_gate", value: "ok", domain: target.hostname, path: metrics, httpOnly: true }]);
      await run(url.origin);
    } finally {
      gate.close();
      gate.closeAllConnections();
    }
  },
});

test.skip(!process.env.E2E_STORAGE_STATE || process.env.VERCEL_TARGET_ENV !== "staging",
  "Requer administrador de teste e build com telemetria de staging.");

test("mede a entrada e cada destino administrativo depois do conteúdo principal", async ({ page, entryUrl }) => {
  const samples: { name: string; screen: string; durationMs: number }[] = [];
  page.on("response", response => {
    const request = response.request();
    if (new URL(request.url()).pathname !== "/api/telemetry/web-vitals") return;
    const metric = request.postDataJSON();
    if (["entry.ready","navigation.ready"].includes(metric?.name) && response.status() === 204) samples.push(metric);
  });
  await page.goto(entryUrl);
  await expect(page.locator("main .church-dashboard-grid")).toBeVisible();
  await expect(page.getByRole("region", { name: "Aniversariantes", exact: true })).toBeVisible();
  await expect.poll(() => samples.map(s => s.screen)).toEqual(["dashboard"]);
  const screens = [
    ["Membros","members"], ["Organização","regions"], ["Congregações","congregations"], ["Cargos","positions"],
    ["Usuários","users"], ["Eventos","events"], ["Documentos","documents"], ["Patrimônio","assets"], ["Auditoria","audit"],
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
