import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

vi.mock("server-only", () => ({}));

it("limita os campos registrados a tipos e categorias conhecidas", async () => {
  const info = vi.spyOn(console, "info").mockImplementation(() => {});
  const send = (overrides: object) => POST(new Request("http://localhost/api/telemetry/web-vitals", {
    method: "POST", body: JSON.stringify({
      name: "LCP", value: 2, rating: "good", route: "/eventos/marcador/check-in?x=marcador",
      entryKind: { extra: "marcador" }, id: "marcador", navigationType: "marcador", ...overrides,
    }),
  }));
  expect((await send({})).status).toBe(204);
  expect(info).toHaveBeenCalledWith("[web-vitals]", expect.objectContaining({ route: "/eventos/[eventId]/check-in" }));
  expect(JSON.stringify(info.mock.calls)).not.toContain("marcador");
  info.mockClear();
  expect((await send({ name: ["LCP"] })).status).toBe(400);
  expect((await send({ route: "/nao-catalogado/marcador" })).status).toBe(400);
  expect((await send({ extra: "á".repeat(3000) })).status).toBe(413);
  expect(info).not.toHaveBeenCalled();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("web vitals telemetry", () => {
  it("aceita somente o conjunto mínimo e não persiste dados pessoais", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const response = await POST(new Request("http://localhost/api/telemetry/web-vitals", {
      method: "POST",
      body: JSON.stringify({
        id: "v4-123",
        name: "LCP",
        value: 842.4,
        delta: 12.2,
        rating: "good",
        navigationType: "navigate",
        route: "/membros",
        entryKind: "first-entry",
      }),
    }));

    expect(response.status).toBe(204);
    expect(info).toHaveBeenCalledWith("[web-vitals]", expect.objectContaining({
      name: "LCP",
      route: "/membros",
    }));
  });

  it("rejeita métricas fora da lista permitida", async () => {
    const response = await POST(new Request("http://localhost/api/telemetry/web-vitals", {
      method: "POST",
      body: JSON.stringify({ name: "EMAIL", value: 1, rating: "good", route: "/" }),
    }));

    expect(response.status).toBe(400);
  });
});

it("oculta o segredo do convite mesmo quando um cliente envia o caminho completo", async () => {
  const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
  const result = await POST(new Request("http://localhost/api/telemetry/web-vitals", {
    method: "POST",
    body: JSON.stringify({ name: "LCP", value: 1, rating: "good", route: "/convite/segredo-do-teste" }),
  }));
  expect(result.status).toBe(204);
  expect(info).toHaveBeenCalledWith("[web-vitals]", expect.objectContaining({ route: "/convite/[token]" }));
});

it.each([
  ["organization.regions.ready", "[organization-performance]"],
  ["organization.congregation.edit.ready", "[organization-performance]"],
  ["users.editor.ready", "[users-performance]"],
  ["users.editor.finance.ready", "[users-performance]"],
  ["login.form.ready", "[login-performance]"],
  ["login.dashboard.ready", "[login-performance]"],
])("registra apenas o tempo da interação %s em staging", async (name, label) => {
  vi.stubEnv("VERCEL_TARGET_ENV", "staging");
  const info = vi.spyOn(console, "info").mockImplementation(() => {});
  const post = (durationMs: number) => POST(new Request("http://localhost/api/telemetry/web-vitals", {
    method: "POST", body: JSON.stringify({ name, durationMs, notes: "campo fictício" }),
  }));
  expect((await post(-1)).status).toBe(400);
  expect((await post(246)).status).toBe(204);
  expect(info.mock.calls).toEqual([[label, { operation: name, durationMs: 246 }]]);
  vi.stubEnv("VERCEL_TARGET_ENV", "production");
  await post(525);
  expect(info).toHaveBeenCalledTimes(1);
});

it.each(["entry.ready", "navigation.ready"])("valida %s sem registrar URL, sessão ou dados digitados", async name => {
  vi.stubEnv("VERCEL_TARGET_ENV", "staging");
  const info = vi.spyOn(console, "info").mockImplementation(() => {});
  const submit = (screen: unknown, durationMs: number) => POST(new Request("http://localhost/api/telemetry/web-vitals", {
    method: "POST", body: JSON.stringify({ name, screen, durationMs, url: "/membros?busca=privada", id: "privado" }),
  }));
  for (const screen of ["__proto__", "finance", "/membros", ["users"], null]) {
    expect((await submit(screen, 40)).status).toBe(400);
  }
  for (const duration of [-1, 0.5, 120001]) expect((await submit("dashboard", duration)).status).toBe(400);
  expect((await submit("dashboard", 185)).status).toBe(204);
  vi.stubEnv("VERCEL_TARGET_ENV", "production");
  expect((await submit("dashboard", 123)).status).toBe(204);
  expect(info.mock.calls).toEqual([["[navigation-performance]", { operation: name, screen: "dashboard", durationMs: 185 }]]);
});
