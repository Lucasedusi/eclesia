import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cacheTags } from "@/lib/cache-tags";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { getMemberFormCatalog } from "./member-form-options.service";
import { getMemberEditData, getMemberFilters } from "./member.service";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: (fetch?: typeof globalThis.fetch) => createClient("http://localhost:54321", "test", { global: { fetch } }),
}));
const context = {
  church: { id: "church" },
  access: { id: "access-a", scope: "CONGREGATION", congregationId: "unit" },
  permissions: [PERMISSIONS.memberRolesManage, PERMISSIONS.membersManageSensitiveIdentity,
    PERMISSIONS.membersEditPastoralNotes, PERMISSIONS.organizationView],
} as AuthContext;
const memberId = "60000000-0000-4000-8000-000000000001";
const request = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://localhost:54321");
  vi.stubGlobal("fetch", request);
  request.mockReset().mockImplementation(async () => Response.json([]));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("reaproveita os catálogos ativos entre filtros e cadastro e dispensa cargos na edição", async () => {
  await getMemberFilters(context);
  await getMemberFormCatalog(context);
  await getMemberFormCatalog(context, "edit");
  expect(request).toHaveBeenCalledTimes(6);
  const urls = request.mock.calls.map(([url]) => new URL(String(url)));
  expect(urls.filter(url => url.pathname.endsWith("/roles"))).toHaveLength(2);
  expect(new Set(urls.map(String)).size).toBe(3);
  for (const [index, url] of urls.entries()) {
    if (url.pathname.endsWith("/congregations")) expect(url.searchParams.get("id")).toBe("eq.unit");
    expect(url.searchParams.get("status")).toBe("eq.ACTIVE");
    const init = request.mock.calls[index][1];
    expect(init?.cache).toBe("force-cache");
    expect(init?.next?.tags).toContain(cacheTags.memberFilters("church"));
    expect(init?.next?.tags).toContain(url.pathname.split("/").pop() + ":church");
    expect(new Headers(init?.headers).get("X-Eklesias-Access")).toContain("access-a");
  }
});

it("separa permissões e vínculos mesmo com a mesma sessão", async () => {
  for (const access of [context, { ...context, permissions: [] }, { ...context, access: { ...context.access, id: "access-b" } }]) {
    await getMemberFormCatalog(access, "edit");
  }
  const keys = request.mock.calls.map(([, init]) => new Headers(init?.headers).get("X-Eklesias-Access"));
  expect(new Set(keys).size).toBe(3);
});

it("busca apenas os blocos permitidos da edição em uma leitura sem cache", async () => {
  request.mockImplementationOnce(async () => Response.json([{ id: memberId, identity: { rg: "Teste" }, pastoral: [{ notes: "Nota" }] }]));
  expect(await getMemberEditData(context, memberId)).toMatchObject({ rg: "Teste", pastoral_notes: "Nota" });
  expect(request).toHaveBeenCalledTimes(1);
  const [url, init] = request.mock.calls[0];
  expect(init?.cache).not.toBe("force-cache");
  const params = new URL(String(url)).searchParams;
  for (const prefix of ["", "identity.", "pastoral."]) {
    expect(params.get(prefix + "church_id")).toBe("eq.church");
    expect(params.get(prefix + "deleted_at")).toBe("is.null");
  }
  expect(params.get("congregation_id")).toBe("eq.unit");
  expect(params.get("select")).not.toContain("member_roles");
  await getMemberEditData({ ...context, permissions: [] }, memberId);
  expect(new URL(String(request.mock.calls[1][0])).searchParams.get("select")).not.toMatch(/identity|pastoral/);
});

it("interrompe a edição se a consulta falhar", async () => {
  request.mockImplementationOnce(async () => Response.json({ message: "failure" }, { status: 400 }));
  await expect(getMemberEditData(context, memberId)).rejects.toThrow("MEMBER_EDIT_LOAD_FAILED");
});
