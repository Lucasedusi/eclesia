import { afterEach, beforeEach, expect, it, vi } from "vitest";

const request = vi.fn<typeof fetch>();
const entries = new Map<string, string>();
let now = 0;

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_LOGIN_TIMINGS", "true");
  entries.clear();
  now = 100;
  vi.stubGlobal("performance", { now: () => now, timeOrigin: 5000 });
  vi.stubGlobal("sessionStorage", {
    setItem: (key: string, value: string) => entries.set(key, value),
    removeItem: (key: string) => entries.delete(key),
    getItem: (key: string) => entries.get(key) ?? null,
  });
  vi.stubGlobal("document", { visibilityState: "visible" });
  vi.stubGlobal("fetch", request.mockReset().mockResolvedValue(new Response(null, { status: 204 })));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("mede uma vez e usa a sessão do próprio domínio para acessar o staging protegido", async () => {
  const login = await import("./login-timings");
  login.trackLoginNavigation("/login", 80);
  login.reportLoginFormReady();
  login.reportLoginFormReady();
  expect(request).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledWith("/api/telemetry/web-vitals", expect.objectContaining({
    credentials: "same-origin", referrerPolicy: "no-referrer",
    body: JSON.stringify({ name: "login.form.ready", durationMs: 20 }),
  }));
});

it("descarta erros, outros destinos e tentativas vencidas antes de medir um login válido", async () => {
  const login = await import("./login-timings");
  login.startLoginSubmission();
  login.clearLoginSubmission();
  login.reportLoginDashboardReady();
  login.startLoginSubmission();
  login.trackLoginNavigation("/financeiro", now);
  login.reportLoginDashboardReady();
  login.startLoginSubmission();
  now += 120_001;
  login.reportLoginDashboardReady();
  expect(request).not.toHaveBeenCalled();
  login.startLoginSubmission();
  now += 40;
  vi.resetModules();
  const dashboard = await import("./login-timings");
  dashboard.trackLoginNavigation("/", 0);
  dashboard.reportLoginDashboardReady();
  dashboard.reportLoginDashboardReady();
  expect(request).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[0][1]?.body).toBe(JSON.stringify({ name: "login.dashboard.ready", durationMs: 40 }));
});
