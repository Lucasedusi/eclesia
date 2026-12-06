import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
function database({ edit = false } = {}) {
  const records: Record<string, Record<string, unknown>[]> = {
    regions: [{ id: "region", name: "Regional", church_id: "church", deleted_at: null }], roles: [],
    congregations: [
      { ...congregation, id: edit ? editId : congregation.id },
      { ...congregation, id: "arquivada", deleted_at: "2026-12-01" },
      { ...congregation, id: "outra-igreja", church_id: "other" },
    ],
  };
  const from = vi.fn((table: string) => {
    const filters: [string, unknown][] = [];
    const result = () => {
      const data = records[table].filter((row) => filters.every(([key, value]) => row[key] === value));
      return { data, error: null };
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

afterEach(() => { vi.unstubAllEnvs(); });

beforeEach(() => { vi.clearAllMocks(); mocks.access.mockResolvedValue(context); });

describe("detalhes da Congregação", () => {
  it.each([
    { permissions: ["organization.view", "congregation_documents.view"] },
    { permissions: ["organization.view"] },
  ])("lê somente a ficha com as permissões $permissions", async ({ permissions }) => {
    mocks.access.mockResolvedValue({ ...context, permissions });
    const from = database();
    expect(await getCongregationDetails(congregation.id)).toMatchObject({
      id: congregation.id, notes: congregation.notes, energy: "123", water: "456",
    });
    expect(mocks.access).toHaveBeenCalledWith("organization.view");
    expect(from.mock.calls).toEqual([["congregations"]]);
  });

  it.each(["arquivada", "outra-igreja", "inexistente"])("omite a Congregação %s", async (id) => {
    database();
    expect(await getCongregationDetails(id)).toBeNull();
  });
});

describe("catálogo e edição de Congregações", () => {
  it("busca e devolve apenas as colunas da lista, inclusive para o administrador", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.invalid");
    const from = database();
    const catalog = await getOrganizationData();
    const index = from.mock.calls.findIndex(([table]) => table === "congregations");
    const select = from.mock.results[index].value.select;
    expect(select).toHaveBeenCalledWith("id, region_id, name, code, pastor_name, pastor_spouse_name, city, state, is_headquarters, display_order, status, created_at");
    const [item] = catalog.congregations;
    expect(item).toMatchObject({ name: congregation.name, regionName: "Regional", pastorSpouseName: congregation.pastor_spouse_name, createdAt: congregation.created_at });
    for (const key of ["phone", "whatsapp", "email", "zipCode", "address", "number", "complement", "district", "country", "energy", "water", "notes", "updatedAt"]) {
      expect(item).not.toHaveProperty(key);
    }
  });

  it("reserva a leitura persistente ao administrador da igreja", async () => {
    mocks.access.mockResolvedValue({ ...context, access: { role: "SECRETARY", scope: "CONGREGATION" } });
    database();
    await getOrganizationData();
    expect(mocks.client).toHaveBeenCalledWith(undefined);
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
