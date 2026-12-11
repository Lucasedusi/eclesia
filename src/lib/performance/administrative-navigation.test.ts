import { afterEach, beforeEach, expect, it, vi } from "vitest";

const request = vi.fn();
const frames: FrameRequestCallback[] = [];
const location = { pathname: "/membros" };
let now: number;
function paint() {
  for (const frame of frames.splice(0)) frame(now);
}

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_ADMIN_NAVIGATION_TIMINGS", "true");
  frames.length = 0;
  now = 30;
  location.pathname = "/membros";
  vi.stubGlobal("document", Object.assign(new EventTarget(), { visibilityState: "visible" }));
  vi.stubGlobal("window", Object.assign(new EventTarget(), { location }));
  vi.stubGlobal("performance", { now: () => now });
  vi.stubGlobal("fetch", request.mockReset().mockResolvedValue(null));
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => frames.push(fn));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("espera os dois painéis e a oportunidade de pintura e envia uma única medição", async () => {
  const nav = await import("./administrative-navigation");
  nav.startAdministrativeVisit("/");
  location.pathname = "/";
  nav.markAdministrativeContent("dashboard", "birthdays");
  expect(frames).toHaveLength(0);
  nav.markAdministrativeContent("dashboard", "content");
  paint();
  expect(request).not.toHaveBeenCalled();
  now = 176;
  paint();
  nav.markAdministrativeContent("dashboard", "content");
  paint();
  expect(request).toHaveBeenCalledExactlyOnceWith("/api/telemetry/web-vitals", expect.objectContaining({
    credentials: "same-origin", redirect: "error", referrerPolicy: "no-referrer",
    body: JSON.stringify({ name: "navigation.ready", screen: "dashboard", durationMs: 146 }),
  }));
});

it("separa a entrada direta das navegações e ignora telas substituídas", async () => {
  const nav = await import("./administrative-navigation");
  nav.startAdministrativeVisit("/membros", true);
  nav.markAdministrativeContent("members", "content");
  paint();
  paint();
  expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({ name: "entry.ready", screen: "members", durationMs: 30 });
  nav.startAdministrativeVisit("/usuarios");
  location.pathname = "/usuarios";
  nav.markAdministrativeContent("users", "content");
  nav.startAdministrativeVisit("/eventos");
  location.pathname = "/eventos";
  paint();
  paint();
  nav.markAdministrativeContent("events", "content");
  document.dispatchEvent(new Event("visibilitychange"));
  paint();
  paint();
  expect(request).toHaveBeenCalledTimes(1);
});

it("descarta redirecionamentos, abas ocultas, rotas sem medição e navegações vencidas", async () => {
  const nav = await import("./administrative-navigation");
  for (const path of ["/membros", "/financeiro", "/membros/123/editar"]) nav.startAdministrativeVisit(path);
  nav.markAdministrativeContent("members", "content");
  nav.startAdministrativeVisit("/usuarios");
  nav.checkAdministrativeDestination("/login");
  location.pathname = "/usuarios";
  nav.markAdministrativeContent("users", "content");
  nav.startAdministrativeVisit("/eventos");
  location.pathname = "/eventos";
  nav.markAdministrativeContent("events", "content");
  now += 120001;
  paint();
  paint();
  expect(request).not.toHaveBeenCalled();
});

it("não envia em produção", async () => {
  vi.stubEnv("NEXT_PUBLIC_ADMIN_NAVIGATION_TIMINGS", "false");
  const nav = await import("./administrative-navigation");
  nav.startAdministrativeVisit("/membros", true);
  nav.markAdministrativeContent("members", "content");
  paint();
  paint();
  expect(request).not.toHaveBeenCalled();
});
