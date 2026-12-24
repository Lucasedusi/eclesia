import { beforeEach, expect, it, vi } from "vitest";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { readAssetPage } from "./asset-page.service";

const mock = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/modules/auth/services/access-context.service", () => ({ requireAccessContext: mock.access }));
vi.mock("@/lib/supabase/render-client", () => ({ getRenderClient: () => ({ rpc: mock.rpc }) }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(url); } }));

const admin = { id: crypto.randomUUID(), role: "ADMIN", scope: "CHURCH", status: "ACTIVE" };
const context = { church: { id: "active" }, access: admin, permissions: [PERMISSIONS.assetsView] };
const item = {
  id: crypto.randomUUID(), assetNumber: "5", name: "Câmera", category: "MEDIA", location: null,
  quantity: 1, amount: "1000.25", isEstimated: true,
};
const page = {
  headquartersId: crypto.randomUUID(), page: 2, total: 21, units: 49, amount: "14500.25",
  hasEstimates: true, items: [{ ...item, renavam: "unexpected" }],
};
beforeEach(() => {
  vi.resetAllMocks();
  mock.access.mockResolvedValue(context);
  mock.rpc.mockResolvedValue({ data: page, error: null });
});

it("usa apenas a igreja autenticada, mantém os totais filtrados e remove campos alheios à listagem", async () => {
  const result = await readAssetPage({ search: "  câmera ", category: "MEDIA", page: 2 });
  expect(mock.access).toHaveBeenCalledWith(PERMISSIONS.assetsView);
  expect(mock.rpc).toHaveBeenCalledExactlyOnceWith("get_church_asset_page", {
    p_church_id: "active", p_search: "câmera", p_category: "MEDIA", p_page: 2,
  });
  expect(result).toEqual({ status: "success", canManage: false, canExport: false,
    scope: { accessId: admin.id, headquartersId: page.headquartersId }, data: {
    page: 2, total: 21, units: 49, amount: "14500.25", hasEstimates: true, items: [item],
  } });
});

it("omite a categoria para listar todos e distingue ausência de Sede de uma lista vazia", async () => {
  mock.rpc.mockResolvedValueOnce({ data: null, error: null });
  expect((await readAssetPage({ search: "", category: "", page: 1 })).status).toBe("configuration");
  expect(mock.rpc).toHaveBeenCalledWith("get_church_asset_page", { p_church_id: "active", p_search: "", p_page: 1 });
  mock.rpc.mockResolvedValueOnce({ data: { ...page, page: 1, total: 0, units: 0, amount: "0", items: [], hasEstimates: false } });
  expect((await readAssetPage({ search: "", category: "", page: 1 })).status).toBe("success");
});

it.each([{ role: "VIEWER" }, { scope: "CONGREGATION" }, { status: "INACTIVE" }])("recusa acesso incompatível %o", async restriction => {
  mock.access.mockResolvedValue({ ...context, access: { ...admin, ...restriction } });
  await expect(readAssetPage({ search: "", category: "", page: 1 })).rejects.toThrow("/acesso-negado");
  expect(mock.rpc).not.toHaveBeenCalled();
});

it.each([{ page: -1 }, { page: 0.5 }, { category: "INVALID" }, { search: "x".repeat(161) }, { churchId: "other" }])(
  "recusa filtros inválidos %o", async extra => {
    expect((await readAssetPage({ search: "", category: "", page: 1, ...extra })).status).toBe("error");
    expect(mock.rpc).not.toHaveBeenCalled();
  },
);

it("não envia erros do provedor nem respostas inválidas para a interface", async () => {
  const query = { search: "", category: "", page: 1 };
  mock.rpc.mockResolvedValueOnce({ data: null, error: { message: "internal" } })
    .mockResolvedValueOnce({ data: { ...page, items: Array(21).fill(item) } })
    .mockRejectedValueOnce(new Error("internal"));
  for (let i = 0; i < 3; i++) expect(await readAssetPage(query)).toEqual({ status: "error" });
});
