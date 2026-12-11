import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCongregationForEditAction, listPositionsAction, updateCongregationAction, updateRegionAction } from "../actions/organization.actions";
import { INITIAL_ORGANIZATION_ACTION_STATE } from "../types/organization.types";
import { cacheTags } from "@/lib/cache-tags";
import { getCongregationDetails, getOrganizationData, getRegionDetails } from "./organization.service";

const mocks = vi.hoisted(() => ({ client: vi.fn(), access: vi.fn(), updateTag: vi.fn() }));
vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn(), updateTag: mocks.updateTag }));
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

describe("paginação dos cargos", () => {
  const filters = { search: " diácono ", status: "ACTIVE", sort: "NAME", page: 2 };

  it("envia filtros e página em uma única leitura da igreja autenticada", async () => {
    const page = { page: 2, total: 21, items: [{ id: editId, name: "Diácono", femaleName: "Diaconisa",
      abbreviation: null, femaleAbbreviation: null, description: null, displayOrder: 1, status: "ACTIVE",
      createdAt: "2026-12-10", updatedAt: "2026-12-10", secret: "omit" }] };
    const rpc = vi.fn().mockResolvedValue({ data: page, error: null });
    mocks.client.mockResolvedValue({ rpc });
    const result = await listPositionsAction({ ...filters, churchId: "other" });
    expect(mocks.access).toHaveBeenCalledExactlyOnceWith("organization.view");
    expect(rpc).toHaveBeenCalledExactlyOnceWith("get_organization_position_page", {
      p_church_id: "church", p_search: "diácono", p_status: "ACTIVE", p_sort: "NAME", p_page: 2,
    });
    expect(result).toMatchObject({ status: "success", data: { total: 21, page: 2 } });
    expect(JSON.stringify(result)).not.toContain("secret");
  });

  it("rejeita página e ordenação inválidas sem acessar o banco", async () => {
    expect(await listPositionsAction({ ...filters, page: 0, sort: "REGION" })).toMatchObject({ status: "error" });
    expect(mocks.client).not.toHaveBeenCalled();
  });

  it("impede a leitura após perda de permissão", async () => {
    mocks.access.mockRejectedValue(new Error("acesso negado"));
    await expect(listPositionsAction(filters)).rejects.toThrow("acesso negado");
    expect(mocks.client).not.toHaveBeenCalled();
  });
});

describe("acesso às Regionais e Congregações", () => {
  it.each([
    ["ADMIN", "CHURCH", ["regions.manage"], true, false],
    ["ADMIN", "CHURCH", ["congregations.manage"], false, true],
    ["ADMIN", "CONGREGATION", ["regions.manage", "congregations.manage"], false, false],
    ["SECRETARY", "CHURCH", ["regions.manage", "congregations.manage"], false, false],
  ] as const)("aplica as permissões de edição no catálogo de %s/%s com %j", async (role, scope, permissions, regions, congregations) => {
    mocks.access.mockResolvedValue({ ...context, access: { role, scope }, permissions: ["organization.view", ...permissions] });
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.invalid");
    database();
    expect((await getOrganizationData()).management).toMatchObject({ regions, congregations });
    expect(mocks.access).toHaveBeenCalledExactlyOnceWith("organization.view");
  });

  it("revalida o acesso para cada ficha e para a edição após a listagem", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.invalid");
    database({ edit: true });
    mocks.access.mockResolvedValue({
      ...context, permissions: ["organization.view", "regions.manage", "congregations.manage"],
    });
    expect((await getOrganizationData()).management).toMatchObject({ regions: true, congregations: true });
    mocks.client.mockClear();
    mocks.access.mockResolvedValue(context);
    const form = new FormData();
    for (const [key, value] of Object.entries({ id: editId, name: "Edição de teste", country: "Brasil", status: "ACTIVE" })) {
      form.set(key, value);
    }
    expect((await updateRegionAction(INITIAL_ORGANIZATION_ACTION_STATE, form)).status).toBe("error");
    expect((await updateCongregationAction(INITIAL_ORGANIZATION_ACTION_STATE, form)).status).toBe("error");
    expect((await getCongregationForEditAction(editId)).status).toBe("error");
    mocks.access.mockRejectedValue(new Error("acesso negado"));
    await expect(getRegionDetails(editId)).rejects.toThrow("acesso negado");
    await expect(getCongregationDetails(editId)).rejects.toThrow("acesso negado");
    await expect(getOrganizationData()).rejects.toThrow("acesso negado");
    expect(mocks.client).not.toHaveBeenCalled();
    expect(mocks.updateTag).not.toHaveBeenCalled();
  });
});

describe("salvamento da Congregação", () => {
  const rpc = vi.fn();

  beforeEach(() => {
    mocks.access.mockResolvedValue({ ...context, permissions: ["organization.view", "congregations.manage"] });
    mocks.client.mockResolvedValue({ rpc });
  });

  function save(status = "ACTIVE") {
    const form = new FormData();
    for (const [key, value] of Object.entries({ id: editId, name: "Nome atualizado", country: "Brasil", status })) {
      form.set(key, value);
    }
    return updateCongregationAction(INITIAL_ORGANIZATION_ACTION_STATE, form);
  }

  it("salva a Sede sem Regional em uma chamada e atualiza o catálogo", async () => {
    rpc.mockResolvedValue({ data: editId, error: null });
    expect((await save()).status).toBe("success");
    expect(rpc).toHaveBeenCalledExactlyOnceWith("save_congregation_registration", expect.objectContaining({
      p_church_id: context.church.id, p_id: editId, p_details: expect.objectContaining({ region_id: null }),
    }));
    expect(mocks.updateTag).toHaveBeenCalledExactlyOnceWith(cacheTags.congregations(context.church.id));
  });

  it.each([
    ["ACTIVE", "Selecione uma Regional para a Congregação", {
      message: "Selecione uma Regional ativa.", fieldErrors: { regionId: ["Selecione uma Regional ativa."] },
    }],
    ["INACTIVE", "A Congregação Sede não pode ser inativada ou excluída", {
      message: "A Congregação Sede não pode ser inativada.",
    }],
  ] as const)("preserva a validação na edição: %s – %s", async (status, message, expected) => {
    rpc.mockResolvedValue({ data: null, error: { code: "P0001", message } });
    expect(await save(status)).toEqual({ status: "error", ...expected });
    expect(mocks.updateTag).not.toHaveBeenCalled();
  });

  it("mantém a resposta de cadastro não encontrado", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await save()).toEqual({ status: "error", message: "Congregação não encontrada." });
    expect(mocks.updateTag).not.toHaveBeenCalled();
  });
});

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
    expect(from).not.toHaveBeenCalledWith("roles");
    expect(catalog).not.toHaveProperty("positions");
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
