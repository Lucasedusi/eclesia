import { beforeEach, expect, it, vi } from "vitest";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { POST } from "./route";

const mock = vi.hoisted(() => ({ auth: vi.fn(), rpc: vi.fn(), identity: vi.fn(), render: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/modules/auth/services/access-context.service", () => ({ resolveAccessContext: mock.auth }));
vi.mock("@/lib/supabase/render-client", () => ({ getRenderClient: () => mock }));
vi.mock("@/modules/assets/services/asset.service", () => ({ loadAssetRecord: vi.fn() }));
vi.mock("@/modules/organization/services/organization-report-data.service", () => ({ loadOrganizationReportChurch: mock.identity }));
vi.mock("@/modules/assets/services/asset-category-pdf.service", () => ({ createAssetCategoryPdf: mock.render }));
vi.mock("@/modules/assets/services/asset-category-workbook.service", () => ({ createAssetCategoryWorkbook: mock.render }));

const headquartersId = crypto.randomUUID();
const context = {
  church: { id: crypto.randomUUID() },
  access: { id: crypto.randomUUID(), role: "ADMIN", status: "ACTIVE", scope: "CHURCH" },
  permissions: [PERMISSIONS.assetsView, PERMISSIONS.assetsReportsExport],
};
const options = { category: "VEHICLE", format: "pdf" };
const report = {
  version: "snapshot", units: 21, amount: "210.00", hasEstimates: false,
  items: Array.from({ length: 21 }, (_, index) => ({
    assetNumber: String(index + 1), name: "Carro", quantity: 1, amount: "10.00", isEstimated: false, location: null,
  })),
};

function request(input: unknown = options, headers = {}) {
  return new Request("http://localhost/api/assets/report", {
    method: "POST", body: JSON.stringify(input), headers: {
      origin: "http://localhost", "content-type": "application/json",
      "X-Asset-Access": context.access.id, "X-Asset-Headquarters": headquartersId, ...headers,
    },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  mock.auth.mockResolvedValue({ status: "ready", context });
  mock.identity.mockResolvedValue({ name: "Igreja" });
  mock.render.mockResolvedValue(new Uint8Array([1, 2, 3]));
});

it.each(["pdf", "xlsx"])("emite %s em uma leitura com auditoria única após gerar todas as linhas", async format => {
  mock.rpc.mockResolvedValueOnce({ data: report }).mockResolvedValueOnce({ data: true });
  const response = await POST(request({ ...options, format }));
  expect(response.status).toBe(200);
  expect(response.headers.get("content-disposition")).toBe(`attachment; filename="patrimonio-veiculos.${format}"`);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const args = { p_church_id: context.church.id, p_headquarters_id: headquartersId, p_category: "VEHICLE" };
  expect(mock.rpc).toHaveBeenCalledTimes(2);
  expect(mock.rpc).toHaveBeenNthCalledWith(1, "get_church_asset_category_report", args);
  expect(mock.render).toHaveBeenCalledWith(expect.objectContaining({ category: "Veículos", items: report.items }));
  expect(mock.rpc).toHaveBeenNthCalledWith(2, "record_church_asset_category_export", {
    ...args, p_format: format, p_version: report.version,
  });
  expect(mock.render.mock.invocationCallOrder[0]).toBeLessThan(mock.rpc.mock.invocationCallOrder[1]);
});

it("recusa outra origem, filtro de nome, paginação, igreja, categoria e formato adulterados", async () => {
  expect((await POST(request(options, { origin: "https://other.invalid" }))).status).toBe(403);
  expect((await POST(request(options, { "X-Asset-Headquarters": "" }))).status).toBe(400);
  for (const patch of [{ category: "" }, { category: "ALL" }, { format: "csv" }, { page: 1 }, { search: "A" }, { churchId: "x" }]) {
    expect((await POST(request({ ...options, ...patch }))).status).toBe(400);
  }
  expect(mock.auth).not.toHaveBeenCalled();
});

it("exige sessão, vínculo atual, escopo de igreja, administrador e ambas as permissões", async () => {
  mock.auth.mockResolvedValueOnce({ status: "anonymous" });
  expect((await POST(request())).status).toBe(401);
  for (const access of [{ id: crypto.randomUUID() }, { role: "SECRETARY" }, { scope: "CONGREGATION" }, { status: "INACTIVE" }]) {
    mock.auth.mockResolvedValueOnce({ status: "ready", context: { ...context, access: { ...context.access, ...access } } });
    expect((await POST(request())).status).toBe(403);
  }
  for (const permission of context.permissions) {
    mock.auth.mockResolvedValueOnce({ status: "ready", context: { ...context, permissions: [permission] } });
    expect((await POST(request())).status).toBe(403);
  }
  expect(mock.rpc).not.toHaveBeenCalled();
});

it("não emite arquivos vazios, fora do escopo, truncados ou com dados inválidos", async () => {
  for (const [data, status] of [[null, 403], [{ tooLarge: true }, 413], [{ ...report, items: [] }, 404], [{}, 500]]) {
    mock.rpc.mockResolvedValueOnce({ data });
    expect((await POST(request())).status).toBe(status);
  }
  expect(mock.render).not.toHaveBeenCalled();
});

it("descarta o arquivo em caso de mudança dos bens, acesso revogado ou falha na auditoria", async () => {
  for (const [audit, status] of [[{ data: false }, 409], [{ error: { message: "private" } }, 500]]) {
    mock.rpc.mockResolvedValueOnce({ data: report }).mockResolvedValueOnce(audit);
    const response = await POST(request());
    expect(response.status).toBe(status);
    expect(response.headers.get("content-disposition")).toBeNull();
    expect(await response.text()).not.toContain("private");
  }
});
