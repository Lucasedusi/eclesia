import { beforeEach, expect, it, vi } from "vitest";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { emptyAsset } from "@/modules/assets/utils/asset-fields";
import { POST } from "./route";

const mock = vi.hoisted(() => ({
  auth: vi.fn(), rpc: vi.fn(), record: vi.fn(), identity: vi.fn(), render: vi.fn(),
  from: vi.fn(), select: vi.fn(), eq: vi.fn(), is: vi.fn(), maybeSingle: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/modules/auth/services/access-context.service", () => ({ resolveAccessContext: mock.auth }));
vi.mock("@/lib/supabase/render-client", () => ({ getRenderClient: () => mock }));
vi.mock("@/modules/assets/services/asset.service", () => ({ loadAssetRecord: mock.record }));
vi.mock("@/modules/organization/services/organization-report-data.service", () => ({ loadOrganizationReportChurch: mock.identity }));
vi.mock("@/modules/assets/services/asset-pdf.service", () => ({ createAssetPdf: mock.render }));

const id = crypto.randomUUID(), headquartersId = crypto.randomUUID();
const target = { id, revision: 3 };
const admin = { id: crypto.randomUUID(), role: "ADMIN", scope: "CHURCH", status: "ACTIVE" };
const context = {
  church: { id: crypto.randomUUID() }, access: admin,
  permissions: [PERMISSIONS.assetsView, PERMISSIONS.assetsReportsExport, PERMISSIONS.organizationView],
};
const record = { ...target, assetNumber: "42", values: { ...emptyAsset, name: "Câmera", category: "MEDIA" } };
function request(body: unknown = target, headers = {}) {
  return new Request("http://localhost/api/assets/pdf", {
    method: "POST", body: JSON.stringify(body), headers: {
      origin: "http://localhost", "content-type": "application/json",
      "X-Asset-Access": admin.id, "X-Asset-Headquarters": headquartersId, ...headers,
    },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  mock.auth.mockResolvedValue({ status: "ready", context });
  mock.record.mockResolvedValue(record);
  mock.identity.mockResolvedValue({ name: "Igreja" });
  for (const chain of [mock.from, mock.select, mock.eq, mock.is]) chain.mockReturnValue(mock);
  mock.maybeSingle.mockResolvedValue({ data: { name: "Catedral Central" }, error: null });
  mock.render.mockResolvedValue(new TextEncoder().encode("%PDF-1.7"));
  mock.rpc.mockResolvedValue({ data: true, error: null });
});

it("gera da ficha salva e só entrega após auditar a mesma versão, inclusive sem permissão de edição", async () => {
  const res = await POST(request());
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  expect(res.headers.get("content-type")).toBe("application/pdf");
  expect(res.headers.get("content-disposition")).toBe('attachment; filename="patrimonio-PAT-000042.pdf"');
  expect(await res.text()).toBe("%PDF-1.7");
  expect(mock.record).toHaveBeenCalledWith(mock, context.church.id, headquartersId, id);
  expect(mock.render).toHaveBeenCalledWith(expect.objectContaining({ record, headquarters: "Catedral Central" }));
  expect(mock.rpc).toHaveBeenCalledExactlyOnceWith("record_church_asset_export", {
    p_id: id, p_revision: 3, p_church_id: context.church.id,
  });
  expect(mock.render).toHaveBeenCalledBefore(mock.rpc);
});

it("preserva a identidade institucional sem consultar congregações se o administrador não tem acesso à Organização", async () => {
  mock.auth.mockResolvedValueOnce({ status: "ready", context: {
    ...context, permissions: [PERMISSIONS.assetsView, PERMISSIONS.assetsReportsExport],
  } });
  expect((await POST(request())).status).toBe(200);
  expect(mock.from).not.toHaveBeenCalled();
  expect(mock.render).toHaveBeenCalledWith(expect.objectContaining({ headquarters: "Catedral", church: { name: "Igreja" } }));
});

it("recusa origem, conteúdo, tamanho e versões inválidas, inclusive tentativas de enviar dados da ficha", async () => {
  for (const [headers, status] of [
    [{ origin: "" }, 403], [{ origin: "https://example.invalid" }, 403], [{ "sec-fetch-site": "cross-site" }, 403],
    [{ "content-type": "text/plain" }, 415], [{ "X-Asset-Headquarters": "" }, 400],
  ] as const) expect((await POST(request(target, headers))).status).toBe(status);
  for (const body of [{ ...target, churchId: context.church.id }, { ...target, unit_value: 1 },
    { id, revision: 0 }, { id, revision: 1.5 }, { id: "bad", revision: 1 }]) {
    expect((await POST(request(body))).status).toBe(400);
  }
  expect((await POST(request("x".repeat(3000)))).status).toBe(413);
  expect(mock.record).not.toHaveBeenCalled();
});

it("bloqueia ausência de sessão, vínculo trocado, papéis, escopos e permissões indevidos", async () => {
  mock.auth.mockResolvedValueOnce({ status: "anonymous" });
  expect((await POST(request())).status).toBe(401);
  for (const access of [{ id: crypto.randomUUID() }, { status: "INACTIVE" }, { scope: "CONGREGATION" },
    ...["VIEWER", "ACCOUNTANT", "TREASURER", "SECRETARY"].map(role => ({ role }))]) {
    mock.auth.mockResolvedValueOnce({ status: "ready", context: { ...context, access: { ...admin, ...access } } });
    expect((await POST(request())).status).toBe(403);
  }
  for (const permission of context.permissions.slice(0, 2)) {
    mock.auth.mockResolvedValueOnce({ status: "ready", context: { ...context, permissions: [permission] } });
    expect((await POST(request())).status).toBe(403);
  }
  expect(mock.record).not.toHaveBeenCalled();
  expect(mock.rpc).not.toHaveBeenCalled();
});

it("interrompe antes de gerar quando o bem está indisponível ou foi alterado", async () => {
  mock.record.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...record, revision: 4 });
  expect((await POST(request())).status).toBe(404);
  expect((await POST(request())).status).toBe(409);
  expect(mock.render).not.toHaveBeenCalled();
  expect(mock.rpc).not.toHaveBeenCalled();
});

it("descarta bytes se a versão ou a permissão mudou durante a geração ou se falhou a auditoria", async () => {
  mock.rpc.mockResolvedValueOnce({ data: false, error: null })
    .mockResolvedValueOnce({ data: true, error: { message: "private" } })
    .mockRejectedValueOnce(new Error("private"));
  for (const status of [409, 500, 500]) {
    const res = await POST(request());
    expect(res.status).toBe(status);
    expect(res.headers.get("content-disposition")).toBeNull();
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.text()).not.toMatch(/private|%PDF/);
  }
});

it("não registra emissão quando falha a geração", async () => {
  mock.render.mockRejectedValueOnce(new Error("private"));
  const res = await POST(request());
  expect(res.status).toBe(500);
  expect(await res.text()).not.toContain("private");
  expect(mock.rpc).not.toHaveBeenCalled();
});
