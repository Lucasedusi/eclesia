import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { organizationCatalogFetch } from "./organization-catalog-fetch";

vi.mock("server-only", () => ({}));
const origin = "https://catalog.example.invalid";
const request = vi.fn<typeof fetch>();
const headers = { authorization: "Bearer fictitious-user" };
const path = (table: string, church = "church-a") =>
  `${origin}/rest/v1/${table}?church_id=eq.${church}&deleted_at=is.null`;

beforeEach(() => {
  request.mockReset().mockResolvedValue(new Response("[]"));
  vi.stubGlobal("fetch", request);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", origin);
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("cache das leituras administrativas da Organização", () => {
  it.each(["regions", "congregations", "roles"])("mantém autenticação e invalida %s pela igreja e recurso", async (table) => {
    await organizationCatalogFetch("church-a")(path(table), { method: "GET", headers });
    expect(request).toHaveBeenCalledWith(path(table), {
      method: "GET", headers, cache: "force-cache", next: { tags: [`${table}:church-a`], revalidate: 60 },
    });
  });

  it.each([
    [path("roles", "church-b"), "GET", headers],
    [path("roles"), "POST", headers],
    [path("roles"), "GET", {}],
    [path("roles").split("&")[0], "GET", headers],
    [path("profiles"), "GET", headers],
    [path("roles").replace(origin, "https://other.invalid"), "GET", headers],
  ] as const)("deixa as demais requisições com o comportamento original", async (url, method, auth) => {
    const init = { method, headers: auth };
    await organizationCatalogFetch("church-a")(url, init);
    expect(request).toHaveBeenCalledWith(url, init);
  });
});
