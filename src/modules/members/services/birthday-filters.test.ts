import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { birthdayCongregations, listBirthdays } from "./member-birthdays.service";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: (override?: typeof fetch) => createClient("https://example.invalid", "fixture", {
    accessToken: async () => "local-session", global: { fetch: override ?? fetch },
  }),
}));

const context = {
  church: { id: "church" }, access: { id: "access", scope: "CHURCH", role: "ADMIN" },
  permissions: [PERMISSIONS.membersViewBasic, PERMISSIONS.organizationView],
} as AuthContext;
const request = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.invalid");
  vi.stubGlobal("fetch", request.mockReset().mockImplementation(async () =>
    new Response("[]", { headers: { "content-range": "*/0", "content-type": "application/json" } })));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("isola o cache das opções pela igreja, sessão e acesso e invalida pela estrutura", async () => {
  await birthdayCongregations(context);
  await birthdayCongregations({ ...context, access: { ...context.access, id: "other", scope: "CONGREGATION", congregationId: "local" } });
  const [[url, first], [localUrl, local]] = request.mock.calls;
  expect(new URL(String(url)).searchParams.get("church_id")).toBe("eq.church");
  expect(new URL(String(localUrl)).searchParams.get("id")).toBe("eq.local");
  for (const init of [first, local]) {
    expect(init).toMatchObject({ cache: "force-cache", next: { revalidate: 60, tags:
      expect.arrayContaining(["congregations:church", "regions:church", "member-filters:church"]) } });
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer local-session");
  }
  expect(new Headers(first?.headers).get("x-eklesias-access")).toBe("access");
  expect(new Headers(local?.headers).get("x-eklesias-access")).toBe("other");
});

it("mantém aniversariantes fora do cache e não consulta opções sem permissão de estrutura", async () => {
  const basic = { ...context, permissions: [PERMISSIONS.membersViewBasic] };
  expect(await birthdayCongregations(basic)).toEqual([]);
  expect(request).not.toHaveBeenCalled();
  await listBirthdays(context, { period: "today", congregationId: "", regionId: "", search: "" }, [[1209, 1209]], 1);
  expect(request.mock.calls[0][1]?.cache).not.toBe("force-cache");
});
