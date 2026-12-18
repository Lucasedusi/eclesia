import { beforeEach, expect, it, vi } from "vitest";
import { confirmMemberImportAction } from "./member-import.actions";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), batch: vi.fn(), from: vi.fn(), invalidate: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.invalidate }));
vi.mock("@/lib/supabase/server", () => ({ createClient: () => ({ rpc: mocks.rpc, from: mocks.from }) }));
vi.mock("@/modules/auth/services/access-context.service", () => ({
  requireAccessContext: async () => ({ church: { id: "active" } }),
}));
vi.mock("../services/member-import.service", () => ({
  getMemberImportBatch: mocks.batch,
  countImportedWithoutInvalidCpf: async () => 0,
}));
const id = crypto.randomUUID();

beforeEach(() => {
  vi.resetAllMocks();
  mocks.batch.mockResolvedValue({ id, status: "READY" });
});

it("reconcilia o lote concluído mesmo se a confirmação não chegar", async () => {
  mocks.batch.mockResolvedValueOnce({ id, status: "READY" }).mockResolvedValueOnce({ id, status: "COMPLETED" });
  mocks.rpc.mockResolvedValue({ error: { message: "network" } });
  expect(await confirmMemberImportAction(id)).toMatchObject({ success: true, data: { batch: { status: "COMPLETED" } } });
  expect(mocks.rpc).toHaveBeenCalledOnce();
  expect(mocks.from).not.toHaveBeenCalled();
  expect(mocks.invalidate).toHaveBeenCalledWith("/membros");
});

it("não reexecuta um lote já concluído ou invisível", async () => {
  mocks.batch.mockResolvedValueOnce({ id, status: "COMPLETED" }).mockResolvedValueOnce(null);
  expect((await confirmMemberImportAction(id)).success).toBe(true);
  expect((await confirmMemberImportAction(id)).success).toBe(false);
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it("não transforma uma queda de conexão em falha definitiva do lote", async () => {
  mocks.rpc.mockRejectedValue(new Error("network"));
  const result = await confirmMemberImportAction(id);
  expect(result).toMatchObject({ success: false, code: "IMPORT_CONFIRMATION_UNKNOWN" });
  expect(mocks.from).not.toHaveBeenCalled();
});

it("não confirma se a releitura do lote falha", async () => {
  mocks.batch.mockResolvedValueOnce({ id, status: "READY" }).mockRejectedValueOnce(new Error("internal"));
  mocks.rpc.mockResolvedValue({ error: null });
  expect(await confirmMemberImportAction(id)).toMatchObject({ success: false, code: "IMPORT_CONFIRMATION_UNKNOWN" });
});
