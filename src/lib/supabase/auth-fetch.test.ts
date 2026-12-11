import { afterEach, expect, it, vi } from "vitest";
import { authFetch } from "./auth-fetch";

vi.mock("server-only", () => ({}));
const origin = "https://test.invalid";
const url = origin + "/auth/v1/.well-known/jwks.json";
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("compartilha apenas a descoberta pública em andamento e libera a próxima consulta", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", origin);
  const request = vi.fn(async () => Response.json({ keys: [] }));
  vi.stubGlobal("fetch", request);
  const options = { method: "GET", headers: { authorization: "private" } };
  const responses = await Promise.all(Array.from({length: 40}, () => authFetch(url, options)));
  expect(await Promise.all(responses.map(r => r.json()))).toEqual(Array(40).fill({ keys: [] }));
  expect(request).toHaveBeenCalledExactlyOnceWith(url, expect.objectContaining({ credentials: "omit", cache: "no-store" }));
  expect(JSON.stringify(request.mock.calls)).not.toContain("private");
  await authFetch(url, options);
  expect(request).toHaveBeenCalledTimes(2);
});

it("não reutiliza erros, perfis, tokens, outras origens ou chamadas de dados", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", origin);
  const request = vi.fn(async () => Response.json({})).mockRejectedValueOnce(new Error("network"));
  vi.stubGlobal("fetch", request);
  const options = { method: "GET", headers: { authorization: "private" } };
  await expect(authFetch(url, options)).rejects.toThrow("network");
  await authFetch(url, options);
  for (const path of [origin + "/auth/v1/user", origin + "/rest/v1/members", url + "?x", url.replace("test.", "other.")]) {
    await Promise.all([authFetch(path, options), authFetch(path, options)]);
    expect(request).toHaveBeenLastCalledWith(path, options);
  }
  expect(request).toHaveBeenCalledTimes(10);
});
