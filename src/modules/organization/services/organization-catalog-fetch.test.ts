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

it("armazena somente a primeira página padrão de cargos para o vínculo e igreja atuais", async () => {
  const url = origin + "/rest/v1/rpc/get_organization_position_page?p_church_id=church-a&p_page=1&p_search=&p_status=ALL&p_sort=ORDER";
  const catalog = organizationCatalogFetch("church-a", "access-a");
  const init = { method: "GET", headers };
  await catalog(url, init);
  expect(request.mock.calls[0][1]).toMatchObject({
    cache: "force-cache", next: { tags: ["roles:church-a"], revalidate: 60 },
  });
  expect(new Headers(request.mock.calls[0][1]?.headers).get("X-Eklesias-Access")).toBe("access-a");
  for (const other of [url.replace("church-a", "church-b"), url.replace("p_page=1", "p_page=2"), url.replace("p_search=", "p_search=abc")]) {
    await catalog(other, init);
    expect(request).toHaveBeenLastCalledWith(other, init);
  }
});
