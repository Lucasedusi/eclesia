import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCongregationForEditAction } from "../actions/organization.actions";
import { getCongregationDetails, getOrganizationData } from "./organization.service";

const mocks = vi.hoisted(() => ({ client: vi.fn(), access: vi.fn() }));
vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.client }));
vi.mock("@/modules/auth/services/access-context.service", () => ({ requireAccessContext: mocks.access }));

const context = { church: { id: "church" }, access: { role: "ADMIN", scope: "CHURCH" }, permissions: ["organization.view", "congregation_documents.view"] };
const editId = "f6490c7f-1d68-4a80-8a36-4a47ed633af0";
const congregation = { id: "congregation", church_id: "church", deleted_at: null, regions: null, name: "Congregação teste", region_id: "region", pastor_spouse_name: "Dirigente de teste", created_at: "2026-12-04", notes: "Observação de teste", congregation_utility_accounts: { energy_unit: "123", water_account: "456" } };
const active = { church_id: "church", congregation_id: "congregation", upload_status: "ACTIVE", deleted_at: null };

function database({ missing = false, failed = false, edit = false } = {}) {
  const records: Record<string, Record<string, unknown>[]> = {
    regions: [], roles: [],
    congregations: missing ? [] : [{ ...congregation, id: edit ? editId : congregation.id }],
    congregation_documents: [active, active, { ...active, upload_status: "PENDING" }, { ...active, deleted_at: "yesterday" }, { ...active, church_id: "other" }, { ...active, congregation_id: "other" }],
  };
  const from = vi.fn((table: string) => {
    const filters: [string, unknown][] = [];
    const result = () => {
      const data = records[table].filter((row) => filters.every(([key, value]) => row[key] === value));
      return { data, count: data.length, error: failed && table === "congregation_documents" ? { code: "ERROR", message: "Unavailable" } : null };
    };
    const query = {
      select: vi.fn(() => query),
      order: () => query,
      eq: (key: string, value: unknown) => { filters.push([key, value]); return query; },
      is: (key: string, value: unknown) => { filters.push([key, value]); return query; },
      maybeSingle: async () => ({ ...result(), data: result().data[0] ?? null }),
      then: (resolve: (value: ReturnType<typeof result>) => unknown) => Promise.resolve(result()).then(resolve),
    };
    return query;
  });
  mocks.client.mockResolvedValue({ from });
  return from;
}

beforeEach(() => { vi.clearAllMocks(); mocks.access.mockResolvedValue(context); });

describe("congregation document count", () => {
  it("counts only completed, non-archived documents of this congregation and church", async () => {
    database();
    expect((await getCongregationDetails("congregation"))?.documentCount).toBe(2);
    expect(mocks.access).toHaveBeenCalledWith("organization.view");
  });
  it.each([
    { ...context, permissions: ["organization.view"] },
    { ...context, access: { role: "SECRETARY", scope: "CHURCH" } },
    { ...context, access: { role: "ADMIN", scope: "REGION" } },
  ])("does not query documents without church administrator access and permission", async (restricted) => {
    mocks.access.mockResolvedValue(restricted);
    const from = database();
    expect((await getCongregationDetails("congregation"))?.documentCount).toBeNull();
    expect(from).not.toHaveBeenCalledWith("congregation_documents");
  });
  it("does not count documents for an unavailable congregation", async () => {
    const from = database({ missing: true });
    expect(await getCongregationDetails("congregation")).toBeNull();
    expect(from).not.toHaveBeenCalledWith("congregation_documents");
  });
  it("does not show a misleading zero if counting fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      database({ failed: true });
      expect((await getCongregationDetails("congregation"))?.documentCount).toBeNull();
    } finally { log.mockRestore(); }
  });
});

describe("catálogo e edição de Congregações", () => {
  it("busca e devolve apenas as colunas da lista, inclusive para o administrador", async () => {
    const from = database();
    const catalog = await getOrganizationData();
    const index = from.mock.calls.findIndex(([table]) => table === "congregations");
    const select = from.mock.results[index].value.select;
    expect(select).toHaveBeenCalledWith("id, region_id, name, code, pastor_name, pastor_spouse_name, city, state, is_headquarters, display_order, status, created_at, regions(name)");
    const [item] = catalog.congregations;
    expect(item).toMatchObject({ name: congregation.name, pastorSpouseName: congregation.pastor_spouse_name, createdAt: congregation.created_at });
    for (const key of ["phone", "whatsapp", "email", "zipCode", "address", "number", "complement", "district", "country", "energy", "water", "notes", "updatedAt"]) {
      expect(item).not.toHaveProperty(key);
    }
  });

  it("busca a ficha de edição pelo ID e igreja, com os campos completos e sem contar documentos", async () => {
    mocks.access.mockResolvedValue({ ...context, permissions: [...context.permissions, "congregations.manage"] });
    const from = database({ edit: true });
    expect(await getCongregationForEditAction(editId)).toMatchObject({
      status: "success", data: { id: editId, notes: congregation.notes, energy: "123", water: "456" },
    });
    expect(from.mock.calls).toEqual([["congregations"]]);
    mocks.access.mockResolvedValue({ ...context, church: { id: "other" }, permissions: ["congregations.manage"] });
    expect((await getCongregationForEditAction(editId)).status).toBe("error");
  });

  it.each([
    context,
    { ...context, access: { role: "ADMIN", scope: "CONGREGATION" }, permissions: ["congregations.manage"] },
    { ...context, access: { role: "SECRETARY", scope: "CHURCH" }, permissions: ["congregations.manage"] },
  ])("protege a abertura do editor antes da leitura", async (restricted) => {
    mocks.access.mockResolvedValue(restricted);
    expect((await getCongregationForEditAction(editId)).status).toBe("error");
    expect(mocks.access).toHaveBeenCalledWith("organization.view");
    expect(mocks.client).not.toHaveBeenCalled();
  });

  it("valida o identificador antes de consultar o cadastro", async () => {
    expect((await getCongregationForEditAction("inválido")).status).toBe("error");
    expect(mocks.client).not.toHaveBeenCalled();
  });
});
