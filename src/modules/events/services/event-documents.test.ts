import { beforeEach, expect, it, vi } from "vitest";
import { cleanupStaleEventUploads, discardPreparedEventExpenseReceipt, finalizeEventDocument, saveEventExpense } from "./event.service";

const state = vi.hoisted(() => ({
  query: vi.fn(), remove: vi.fn(), download: vi.fn(), access: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: client }));
vi.mock("@/lib/supabase/server", () => ({ createClient: client }));
vi.mock("@/modules/auth/services/access-context.service", () => ({ requireAccessContext: state.access }));

function client() {
  return { from: state.query, storage: { from: () => state } };
}

const doc = {
  id: "doc", church_id: "church", event_id: "event", storage_bucket: "event-documents",
  storage_path: "church/events/event/documents/doc/test.pdf", upload_status: "PENDING",
  document_type: "CARAVAN_PARTICIPANT_LIST", event_group_id: "group", pending_by: "actor",
  mime_type: "application/pdf", file_size: 5, created_at: "2026-01-01T00:00:00Z",
};
function query(data: unknown, error: unknown = null) {
  const result = { data, error, select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(), neq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(), lt: vi.fn().mockReturnThis(), gt: vi.fn().mockReturnThis(), or: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(), single: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockReturnThis(),
    overrideTypes: vi.fn().mockReturnThis(), update: vi.fn().mockReturnThis(), delete: vi.fn().mockReturnThis() };
  state.query.mockReturnValueOnce(result);
  return result;
}
beforeEach(() => {
  vi.resetAllMocks();
  state.access.mockResolvedValue({ church: { id: "church" }, profile: { id: "actor" },
    permissions: ["events.groups.manage", "events.documents.manage"] });
  state.download.mockResolvedValue({ data: new Blob(["%PDF-"]) });
  state.remove.mockResolvedValue({ error: null });
});

it("preserva a referência em falha do Storage e só conta exclusões confirmadas no retry", async () => {
  query([doc]);
  const claim = query({ id: doc.id });
  state.remove.mockResolvedValueOnce({ error: {} });
  expect(await cleanupStaleEventUploads()).toEqual({ examined: 1, removed: 0 });
  expect(claim.update).toHaveBeenCalledWith({ upload_status: "FAILED" });
  expect(claim.eq).toHaveBeenCalledWith("church_id", doc.church_id);
  expect(claim.lt).toHaveBeenCalledWith("pending_expires_at", expect.any(String));
  expect(claim.delete).not.toHaveBeenCalled();
  for (const deleted of [null, { id: doc.id }]) {
    query([{ ...doc, upload_status: "FAILED" }]);
    query({ id: doc.id });
    const finish = query(deleted, deleted ? null : {});
    expect((await cleanupStaleEventUploads()).removed).toBe(deleted ? 1 : 0);
    expect(finish.eq).toHaveBeenCalledWith("upload_status", "FAILED");
    expect(finish.eq).toHaveBeenCalledWith("event_id", doc.event_id);
  }
  query([]);
  expect((await cleanupStaleEventUploads()).removed).toBe(0);
});

it("não remove arquivo já ativado por outro pedido ou fora do evento", async () => {
  query([doc, { ...doc, storage_path: "other/events/event/documents/doc/file" }]);
  query(null);
  expect((await cleanupStaleEventUploads()).removed).toBe(0);
  expect(state.remove).not.toHaveBeenCalled();
});

it("confere igreja e vínculo do envio e mantém o original se outra confirmação vencer", async () => {
  query({ id: "event", church_id: "church" });
  const pending = query(doc);
  const confirm = query(null);
  await expect(finalizeEventDocument("event", "doc")).rejects.toThrow();
  for (const step of [pending, confirm]) {
    expect(step.eq).toHaveBeenCalledWith("church_id", doc.church_id);
    expect(step.eq).toHaveBeenCalledWith("pending_by", doc.pending_by);
    expect(step.eq).toHaveBeenCalledWith("upload_status", "PENDING");
    expect(step.is).toHaveBeenCalledWith("deleted_at", null);
  }
  expect(state.query).toHaveBeenCalledTimes(3);
  expect(state.remove).not.toHaveBeenCalled();
});

it("arquiva somente listas anteriores após ativação e conserva referência em falha", async () => {
  query({ id: "event", church_id: "church" });
  query(doc);
  query({ id: doc.id });
  const lookup = query([doc, { ...doc, id: "prior", storage_path: "church/events/event/documents/prior/test.pdf" }]);
  const archive = query(null, {});
  await expect(finalizeEventDocument("event", "doc")).rejects.toThrow(/arquivar/);
  expect(lookup.order).toHaveBeenCalledWith("created_at", { ascending: false });
  expect(lookup.order).toHaveBeenCalledWith("id", { ascending: false });
  expect(archive.eq).toHaveBeenCalledWith("church_id", doc.church_id);
  expect(archive.eq).toHaveBeenCalledWith("event_group_id", doc.event_group_id);
  expect(state.remove).not.toHaveBeenCalled();
});

it("condiciona a gravação da despesa à versão aberta, mesmo se outra edição ocorrer após a leitura", async () => {
  query({ church_id: "church" });
  query({ receipt_storage_path: null, updated_at: "version" });
  const update = query(null);
  await expect(saveEventExpense({
    eventId: "event", id: "expense", expectedUpdatedAt: "version", amount: 5, name: "Teste", expenseDate: "2026-12-17",
    receiptPath: "", receiptFileName: "", receiptMimeType: "", receiptFileSize: 0,
  })).rejects.toThrow("alterada");
  expect(update.eq).toHaveBeenCalledWith("church_id", "church");
  expect(update.eq).toHaveBeenCalledWith("updated_at", "version");
});

it("preserva comprovante já referenciado mesmo se o formulário for reenviado inválido", async () => {
  query({ church_id: "church" });
  query({ id: "linked" });
  await discardPreparedEventExpenseReceipt("event", "church/events/event/expenses/receipt/test.pdf");
  expect(state.remove).not.toHaveBeenCalled();
});

it("preserva a lista mais nova quando a anterior termina por último e a limpeza fica na fila", async () => {
  const old = { ...doc, storage_path: "church/events/event/caravans/group/participant-list/doc/file.pdf" };
  query({ id: "event", church_id: "church" });
  query(old);
  query({ id: doc.id });
  query([{ ...doc, id: "latest" }, old]);
  const archive = Object.assign(query(null), { count: 1 });
  state.remove.mockResolvedValueOnce({ error: {} });
  await expect(finalizeEventDocument("event", "doc")).resolves.toBeUndefined();
  expect(archive.eq).toHaveBeenCalledWith("id", doc.id);
  expect(archive.eq).toHaveBeenCalledWith("document_type", doc.document_type);
  expect(state.remove).toHaveBeenCalledExactlyOnceWith([old.storage_path]);
});
