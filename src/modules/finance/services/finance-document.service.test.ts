import { beforeEach, it, expect, vi } from "vitest";
import { createHash } from "node:crypto";
import type { FinanceContext } from "../types/finance.types";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ client: vi.fn(), admin: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.client }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.admin }));
import { finalizeFinanceDocument } from "./finance-document.service";
const id = "30000000-0000-4000-8000-000000000001";
const context = {
  churchId: id,
  congregationId: id,
  auth: { profile: { id } },
  capabilities: { create: true, update: false },
} as FinanceContext;
beforeEach(() => vi.resetAllMocks());
function storageFixture() {
  const row = {
    id,
    created_by: id,
    file_name: "test.pdf",
    mime_type: "application/pdf",
    file_size: 6,
    pending_path: `${id}/${id}/${id}/pending.pdf`,
    storage_path: `${id}/${id}/${id}/document.pdf`,
    status: "PENDING",
    content_hash: null,
  };
  const bytes = new Uint8Array([37, 80, 68, 70, 45, 49]);
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: row, error: null }),
  };
  const rpc = vi.fn().mockResolvedValue({
    data: { pendingPath: row.pending_path, storagePath: row.storage_path },
    error: null,
  });
  mocks.client.mockResolvedValue({
    rpc,
    from: () => query,
    storage: {
      from: () => ({
        download: async () => ({ data: new Blob([bytes]), error: null }),
      }),
    },
  });
  const marked = {
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: { id }, error: null }),
  };
  const update = vi.fn().mockReturnValue(marked);
  const remove = vi.fn().mockResolvedValue({ error: null });
  const upload = vi.fn().mockResolvedValue({ error: null });
  mocks.admin.mockReturnValue({
    from: () => ({ update }),
    storage: {
      from: () => ({
        upload,
        remove,
        download: async () => ({ data: new Blob([bytes]), error: null }),
      }),
    },
  });
  return { row, bytes, query, marked, update, remove, upload, rpc };
}
it("recovers a verified object when its first upload response was lost", async () => {
  const { update, upload } = storageFixture();
  upload.mockResolvedValue({ error: { message: "already exists" } });
  await expect(finalizeFinanceDocument(context, id)).resolves.toEqual({
    documentId: id,
  });
  expect(update).toHaveBeenCalledWith(
    expect.objectContaining({ status: "READY" }),
  );
});
it("rechecks a concurrent discard before removing a late copy", async () => {
  const { query, row, marked, rpc, remove } = storageFixture();
  query.maybeSingle
    .mockResolvedValueOnce({ data: row, error: null })
    .mockResolvedValueOnce({ data: { ...row, status: "DISCARDED" }, error: null });
  marked.maybeSingle.mockResolvedValue({ data: null, error: null });
  await expect(finalizeFinanceDocument(context, id)).rejects.toThrow("CONFLICT");
  expect(rpc).toHaveBeenCalledWith("discard_finance_upload", {
    p_church_id: id, p_unit: id, p_upload_id: id,
  });
  expect(remove).toHaveBeenCalledWith([row.pending_path, row.storage_path]);
});
it.each(["READY", "LINKED"])("accepts matching bytes after another finalizer reached %s", async status => {
  const { query, row, bytes, marked, remove } = storageFixture();
  const content_hash = createHash("sha256").update(bytes).digest("hex");
  query.maybeSingle
    .mockResolvedValueOnce({ data: row, error: null })
    .mockResolvedValueOnce({ data: { ...row, status, content_hash }, error: null });
  marked.maybeSingle.mockResolvedValue({ data: null, error: null });
  await expect(finalizeFinanceDocument(context, id)).resolves.toEqual({ documentId: id });
  expect(remove).not.toHaveBeenCalled();
});
it("keeps verified bytes on an ambiguous update or a mismatched hash", async () => {
  const { query, row, marked, remove } = storageFixture();
  marked.maybeSingle.mockResolvedValueOnce({ data: null, error: { message: "timeout" } })
    .mockResolvedValueOnce({ data: null, error: null });
  await expect(finalizeFinanceDocument(context, id)).rejects.toThrow("UNAVAILABLE");
  query.maybeSingle
    .mockResolvedValueOnce({ data: row, error: null })
    .mockResolvedValueOnce({ data: { ...row, status: "LINKED", content_hash: "0".repeat(64) }, error: null });
  await expect(finalizeFinanceDocument(context, id)).rejects.toThrow("UNAVAILABLE");
  expect(remove).not.toHaveBeenCalled();
});
it("rejects document writes before using privileged storage", async () => {
  await expect(
    finalizeFinanceDocument(
      { ...context, capabilities: { ...context.capabilities, create: false } },
      id,
    ),
  ).rejects.toThrow("FORBIDDEN");
  expect(mocks.admin).not.toHaveBeenCalled();
});
