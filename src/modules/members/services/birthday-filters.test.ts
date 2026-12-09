import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { createClient as serverClient } from "@/lib/supabase/server";
import { birthdayFiltersSchema } from "../validations/member-birthdays";
import { birthdayCongregations, getBirthdayNotification, listBirthdays, readBirthdayBatch } from "./member-birthdays.service";

// The shared telemetry helper reads this switch once when the module loads.
vi.hoisted(() => { vi.stubEnv("PERFORMANCE_TELEMETRY_ENABLED", "true"); });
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

it("distingue páginas do cache e contabiliza cada lote na mesma medição", async () => {
  const info = vi.spyOn(console, "info").mockImplementation(() => {});
  try {
    const page = Array.from({ length: 500 }, (_, i) => ({ id: String(i), name: "Unidade", regions: null }));
    request.mockResolvedValueOnce(Response.json(page)).mockResolvedValueOnce(Response.json([{ ...page[0], id: "500" }]));
    const options = await birthdayCongregations(context);
    expect(options).toHaveLength(501);
    expect(request.mock.calls.map(([url]) => new URL(String(url)).searchParams.get("offset"))).toEqual(["0", "500"]);
    expect(info).toHaveBeenCalledWith("[server-performance]", expect.objectContaining({
      operation: "members.birthdays.filters", cachedFetches: 2, status: "success",
    }));
  } finally { info.mockRestore(); }
});

it("mantém a projeção restrita e separa o cache de opções por ministério no caminho legado", async () => {
  for (const ministryId of ["one", "two"]) {
    await birthdayCongregations({
      ...context, access: { ...context.access, scope: "MINISTRY", ministryId },
      permissions: [...context.permissions, PERMISSIONS.ministriesView],
    });
  }
  expect(request).toHaveBeenCalledTimes(2);
  for (const [index, [url, init]] of request.mock.calls.entries()) {
    const params = new URL(String(url)).searchParams;
    expect(params.get("members.member_ministries.ministry_id")).toBe(index ? "eq.two" : "eq.one");
    for (const resource of ["members", "members.member_ministries"]) {
      expect(params.get(resource + ".church_id")).toBe("eq.church");
      expect(params.get(resource + ".deleted_at")).toBe("is.null");
    }
    expect(params.get("members.member_ministries.status")).toBe("eq.ACTIVE");
    expect(params.get("members.member_status")).toBe("eq.ACTIVE");
    expect(params.get("select")).not.toMatch(/whatsapp|full_name|birth_date|member_code/);
    expect(init).toMatchObject({ cache: "force-cache", next: { revalidate: 60 } });
    expect(new Headers(init?.headers).get("x-eklesias-access")).toBe("access");
  }
  await expect(birthdayCongregations({ ...context, access: { ...context.access, scope: "MINISTRY", ministryId: "one" } }))
    .rejects.toThrow("MEMBER_REPORT_PERMISSION_DENIED");
  expect(request).toHaveBeenCalledTimes(2);
});

it("mede cada operação sem registrar a busca, a sessão, o acesso ou os dados da resposta", async () => {
  const info = vi.spyOn(console, "info").mockImplementation(() => {});
  try {
    const scoped = { ...context, church: { ...context.church, id: "tenant-private" }, access: { ...context.access, id: "private-access" } };
    const filters = birthdayFiltersSchema.parse({ search: "Nome confidencial" });
    await birthdayCongregations(scoped);
    await listBirthdays(scoped, filters, [[1209, 1209]], 1);
    await getBirthdayNotification(scoped, true);
    await getBirthdayNotification(scoped, false);
    await readBirthdayBatch(await serverClient(), scoped, filters, [[1227, 1231], [101, 102]], 0, 19, "dashboard");
    const logs = info.mock.calls.map(([, fields]) => fields);
    expect(logs).toEqual([
      expect.objectContaining({ operation: "members.birthdays.filters", cachedFetches: 1, route: "/membros/aniversariantes" }),
      expect.objectContaining({ operation: "members.birthdays.list", supabaseCalls: 1, route: "/membros/aniversariantes" }),
      expect.objectContaining({ operation: "members.birthdays.notification.list", supabaseCalls: 1, route: "/api/members/birthdays/today" }),
      expect.objectContaining({ operation: "members.birthdays.notification.count", supabaseCalls: 1, route: "/api/members/birthdays/today" }),
      expect.objectContaining({ operation: "members.birthdays.dashboard", supabaseCalls: 2, route: "/" }),
    ]);
    for (const log of logs) expect(log).toMatchObject({ status: "success", durationMs: expect.any(Number) });
    expect(JSON.stringify(info.mock.calls)).not.toMatch(/confidencial|local-session|tenant-private|private-access|authorization/i);
  } finally { info.mockRestore(); }
});

it("classifica falhas do provedor como erro sem registrar a mensagem original", async () => {
  const info = vi.spyOn(console, "info").mockImplementation(() => {});
  try {
    request.mockImplementation(async () => Response.json({ message: "private-provider-error" }, { status: 400 }));
    for (const read of [
      () => birthdayCongregations(context),
      () => listBirthdays(context, birthdayFiltersSchema.parse({}), [[1209, 1209]], 1),
      () => getBirthdayNotification(context, true),
    ]) await expect(read()).rejects.toThrow("MEMBER_REPORT_LOAD_FAILED");
    expect(info).toHaveBeenCalledTimes(3);
    for (const [, fields] of info.mock.calls) expect(fields).toMatchObject({ status: "error" });
    expect(JSON.stringify(info.mock.calls)).not.toContain("private-provider-error");
  } finally { info.mockRestore(); }
});
