import { beforeEach, expect, it, vi } from "vitest";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { INITIAL_ASSET_FILTERS } from "../constants/assets";
import { emptyAsset } from "../utils/asset-fields";
import { readAsset, saveAsset } from "./asset.service";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), from: vi.fn(), read: vi.fn(), rpc: vi.fn(),
  insert: vi.fn(), update: vi.fn(), select: vi.fn(), eq: vi.fn(), is: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/modules/auth/services/access-context.service", () => ({ requireAccessContext: mocks.auth }));
vi.mock("@/lib/supabase/render-client", () => ({ getRenderClient: () => mocks }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(url); } }));

const scope = { accessId: crypto.randomUUID(), headquartersId: crypto.randomUUID() };
const admin = {
  access: { id: scope.accessId, role: "ADMIN", scope: "CHURCH", status: "ACTIVE" },
  church: { id: crypto.randomUUID() }, permissions: [PERMISSIONS.assetsView, PERMISSIONS.assetsManage],
};
const id = crypto.randomUUID();
const values = { ...emptyAsset, name: "  Bem ", category: "MEDIA", unit_value: "1.015,75" };
const input = { scope, target: null, values, filters: INITIAL_ASSET_FILTERS };
beforeEach(() => {
  vi.resetAllMocks();
  mocks.auth.mockResolvedValue(admin);
  const chain = { ...mocks, maybeSingle: mocks.read };
  for (const fn of [mocks.from, mocks.insert, mocks.update, mocks.select, mocks.eq, mocks.is]) fn.mockReturnValue(chain);
  mocks.read.mockResolvedValue({ data: { id }, error: null });
  mocks.rpc.mockResolvedValue({ data: {
    headquartersId: scope.headquartersId, total: 1, units: 1, page: 1, items: [], amount: "1015.75", hasEstimates: false,
  } });
});

it("cria na igreja ativa, retorna a lista filtrada e atualiza os totais da Catedral", async () => {
  mocks.rpc.mockResolvedValueOnce({ data: {
    headquartersId: scope.headquartersId, total: 0, units: 0, page: 1, items: [], amount: "0", hasEstimates: false,
  } });
  const result = await saveAsset({ ...input, filters: { search: "Bem", category: "MEDIA", page: 3 } });
  expect(result).toMatchObject({ status: "success", id, page: {
    status: "success", data: { total: 0, items: [] },
    summary: { total: 1, units: 1, amount: "1015.75", hasEstimates: false },
  } });
  expect(result).not.toHaveProperty("page.summary.items");
  expect(mocks.auth).toHaveBeenCalledExactlyOnceWith(PERMISSIONS.assetsView);
  expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({
    church_id: admin.church.id, congregation_id: scope.headquartersId, name: "Bem", unit_value: 1015.75, license_plate: null,
  }));
  expect(mocks.rpc).toHaveBeenCalledTimes(2);
  expect(mocks.rpc).toHaveBeenCalledWith("get_church_asset_page", {
    p_church_id: admin.church.id, p_search: "", p_page: 1,
  });
  expect(mocks.rpc).toHaveBeenCalledWith("get_church_asset_page", {
    p_church_id: admin.church.id, p_category: "MEDIA", p_search: "Bem", p_page: 3,
  });
});

it("reaproveita os totais da página ao salvar sem filtros", async () => {
  expect(await saveAsset(input)).toMatchObject({ status: "success", page: { data: { total: 1 } } });
  expect(mocks.rpc).toHaveBeenCalledTimes(1);
});

it("impede gravação com vínculo alterado, somente leitura ou propriedades injetadas", async () => {
  mocks.auth.mockResolvedValueOnce({ ...admin, permissions: [PERMISSIONS.assetsView] });
  for (const item of [input, { ...input, scope: { ...scope, accessId: crypto.randomUUID() } },
    { ...input, churchId: admin.church.id }, { ...input, values: { ...values, created_by: id } }]) {
    expect((await saveAsset(item)).status).toBe("error");
  }
  expect(mocks.from).not.toHaveBeenCalled();
});

it("condiciona edição à versão, à igreja e à Sede, e sinaliza conflito se nenhuma linha for atualizada", async () => {
  mocks.read.mockResolvedValueOnce({ data: null, error: null });
  expect((await saveAsset({ ...input, target: { id, revision: 4 } })).status).toBe("conflict");
  expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ revision: 5, renavam: null, water_account: null }));
  expect(mocks.eq.mock.calls).toEqual(expect.arrayContaining([
    ["church_id", admin.church.id], ["congregation_id", scope.headquartersId], ["id", id], ["revision", 4],
  ]));
  expect(mocks.is).toHaveBeenCalledWith("deleted_at", null);
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it("trata duplicidade de placa ou RENAVAM sem vazar a resposta do banco", async () => {
  mocks.read.mockResolvedValueOnce({ data: null, error: { code: "23505", message: "church_assets_plate_idx private" } });
  const result = await saveAsset({ ...input, values: { ...values, category: "VEHICLE", license_plate: "ABC1234", renavam: "012345678" } });
  expect(result).toMatchObject({ status: "error", message: expect.stringMatching(/placa/i) });
  expect(JSON.stringify(result)).not.toContain("private");
});

it("mantém o sucesso da gravação quando a atualização da lista falha", async () => {
  mocks.rpc.mockRejectedValueOnce(new Error("timeout"));
  expect(await saveAsset(input)).toEqual({ status: "success", id, page: { status: "error" } });
  expect(mocks.insert).toHaveBeenCalledTimes(1);
});

it("carrega um bem por ID e devolve somente a ficha da Sede, sem dados de auditoria", async () => {
  mocks.read.mockResolvedValueOnce({ error: null, data: {
    ...values, name: "Bem", unit_value: "1015.75", quantity: 1, id, asset_number: "123", revision: 4,
    created_by: "private", church_id: admin.church.id, land_area_m2: null, built_area_m2: null, vehicle_year: null,
  } });
  const result = await readAsset({ scope, id });
  expect(result).toMatchObject({ status: "success", data: { id, revision: 4, assetNumber: "123", values: { unit_value: "1.015,75" } } });
  expect(mocks.eq.mock.calls).toEqual(expect.arrayContaining([
    ["church_id", admin.church.id], ["congregation_id", scope.headquartersId], ["id", id],
  ]));
  expect(mocks.is).toHaveBeenCalledWith("deleted_at", null);
  expect(JSON.stringify(result)).not.toContain("private");
  expect(mocks.rpc).not.toHaveBeenCalled();
});
