import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { DEFAULT_DOCUMENT_LIST_PARAMS } from "../types/document.types";
import { cleanupStaleAdministrativeUploads, finalizeDocumentUploads, getDocumentWorkspaceParts, prepareDocumentUploads, finalizeDocumentReplacement, cancelDocumentReplacement } from "./document.service";

const mocks = vi.hoisted(() => ({ client: vi.fn(), admin: vi.fn(), context: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.client }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.admin }));
vi.mock("@/modules/auth/services/access-context.service", () => ({ requireAccessContext: mocks.context }));

const context = {
  access: { role: "ADMIN", scope: "CHURCH", status: "ACTIVE" },
  permissions: [PERMISSIONS.documentsManage, PERMISSIONS.documentsView],
  church: { id: "church" }, profile: { id: "profile" },
};
const pending = ["one", "two", "three", "four"].map(id => ({
  id, storage_bucket: "administrative-documents", storage_path: `church/category/folder/${id}/file.pdf`, folder_id: "folder", original_file_name: `${id}.pdf`,
}));

function database(categoryStatus = "ACTIVE") {
  const calls: Array<{ table: string; columns?: string; filters: Record<string, unknown>; update?: Record<string, unknown> }> = [];
  const insert = vi.fn(async () => ({ error: null }));
  const from = (table: string) => {
    const call: typeof calls[number] = { table, filters: {} };
    calls.push(call);
    const query = {
      select(columns: string) { call.columns = columns; return query; },
      update(values: Record<string, unknown>) { call.update = values; return query; },
      eq(key: string, value: unknown) { call.filters[key] = value; return query; },
      is(key: string, value: unknown) { return query.eq(key, value); },
      in(key: string, values: string[]) { return query.eq(key, values); },
      insert,
      async maybeSingle() {
        const category = { id: "category", status: categoryStatus };
        const folder = { id: "folder", category_id: category.id, category };
        const record = pending.find(item => item.id === call.filters.id);
        return { data: table === "document_folders" ? folder : table === "document_categories" ? category : record, error: null };
      },
      then(resolve: (result: unknown) => unknown) {
        return Promise.resolve({ data: [...pending].reverse(), error: null, count: 1 }).then(resolve);
      },
    };
    return query;
  };
  let active = 0, peak = 0;
  async function waitForStorage() {
    peak = Math.max(peak, ++active);
    await new Promise<void>(resolve => setImmediate(resolve));
    active--;
  }
  const sign = vi.fn(async () => {
    await waitForStorage();
    return { data: { token: "test" }, error: null };
  });
  const download = vi.fn(async (path: string) => {
    await waitForStorage();
    return { data: new Blob([path === "church/category/folder/two/file.pdf" ? "invalid" : "%PDF-1.5"]), error: null };
  });
  const remove = vi.fn(async () => ({ error: null }));
  mocks.client.mockResolvedValue({ from, storage: { from: () => ({ createSignedUploadUrl: sign, download, remove }) } });
  mocks.admin.mockReturnValue({ storage: { from: () => ({ remove }) } });
  return { calls, insert, download, remove, peak: () => peak };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.context.mockResolvedValue(context);
});
afterEach(() => vi.restoreAllMocks());

describe("administrative documents", () => {
  it("starts the list and statistics with one authorization and returns only UI fields", async () => {
    const stats = Promise.withResolvers<unknown>();
    const rpc = vi.fn(async (name: string, params: Record<string, unknown>) => {
      expect(params).toMatchObject({ p_church_id: context.church.id });
      if (name === "get_administrative_document_workspace_stats") return stats.promise;
      if (name === "search_administrative_documents") return { data: [{ id: "item", title: "Teste", total_count: 1, uploaded_by: "private", notes: "Info" }] };
      return { data: { categories: [{ id: "a", name: "A", status: "ACTIVE", created_at: "unused" }] } };
    });
    mocks.client.mockResolvedValue({ rpc });
    const { corePromise, statsPromise } = getDocumentWorkspaceParts(DEFAULT_DOCUMENT_LIST_PARAMS);
    const core = await corePromise;
    expect(mocks.context).toHaveBeenCalledExactlyOnceWith(PERMISSIONS.documentsView);
    expect(rpc).toHaveBeenCalledTimes(3);
    expect(core.categories[0]).not.toHaveProperty("createdAt");
    expect(core.documents.items[0]).not.toHaveProperty("uploadedBy");
    expect(core.documents.items[0]).toMatchObject({ title: "Teste", notes: "Info" });
    stats.resolve({ data: [{ active_count: 1 }] });
    await expect(statsPromise).resolves.toMatchObject({ active: 1 });
  });

  it("checks the folder and its category together, then prepares ordered, bounded uploads", async () => {
    const db = database();
    const files = pending.map(item => ({ clientId: item.id, title: item.id, originalFileName: item.original_file_name, fileSize: 8 }));
    const results = await prepareDocumentUploads({ folderId: "folder", files });
    expect(mocks.context).toHaveBeenCalledExactlyOnceWith(PERMISSIONS.documentsManage);
    expect(db.calls.filter(c => c.columns)).toEqual([expect.objectContaining({
      table: "document_folders", columns: expect.stringContaining("document_folders_category_same_church_fk"),
      filters: { id: "folder", status: "ACTIVE", church_id: "church", deleted_at: null, "category.church_id": "church", "category.deleted_at": null },
    })]);
    expect(db.peak()).toBe(2);
    expect(results.map(item => item.clientId)).toEqual(files.map(item => item.clientId));
    expect(results.every(item => item.path?.startsWith("church/category/folder/"))).toBe(true);
  });

  it("rejects an archived parent and unauthorized access before preparing any files", async () => {
    const db = database("ARCHIVED");
    await expect(prepareDocumentUploads({ folderId: "folder", files: [] })).rejects.toThrow(/categoria/);
    expect(db.insert).not.toHaveBeenCalled();
    mocks.context.mockResolvedValue({ ...context, access: { ...context.access, scope: "CONGREGATION" } });
    await expect(finalizeDocumentUploads(["one"])).rejects.toThrow(/Administrador/);
    expect(mocks.client).toHaveBeenCalledTimes(1);
  });

  it("loads pending metadata in one read, preserves order and rechecks failures before cleanup", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const db = database();
    const ids = ["one", "two", "three", "four", "one", "missing"];
    const results = await finalizeDocumentUploads(ids);
    expect(db.calls[0].filters).toEqual({ church_id: "church", id: ids, upload_status: "PENDING", deleted_at: null });
    expect(db.calls.filter(c => c.columns)).toHaveLength(2);
    expect(db.calls.filter(c => c.columns)[1].filters).toMatchObject({ id: "two", upload_status: "PENDING" });
    expect(db.peak()).toBe(2);
    expect(db.download).toHaveBeenCalledTimes(4);
    expect(results.map(item => item.documentId)).toEqual(ids);
    expect(results.map(item => item.status)).toEqual(["success", "error", "success", "success", "error", "error"]);
    expect(db.calls.find(c => c.update?.deleted_at)?.filters.storage_path).toBe("church/category/folder/two/file.pdf");
    expect(db.remove).toHaveBeenCalledExactlyOnceWith(["church/category/folder/two/file.pdf"]);
    for (const call of db.calls) expect(call.filters).toMatchObject({ church_id: "church", upload_status: "PENDING", deleted_at: null });
    expect(JSON.stringify(log.mock.calls)).not.toContain("two.pdf");
  });
});

it("uma resposta de uma troca anterior não cancela nem confirma o envio atual", async () => {
  const db = database();
  const current = { ...pending[0], pending_by: "profile", pending_storage_path: "next", pending_original_file_name: "file.pdf" };
  const read = { select: () => read, eq: () => read, is: () => read, maybeSingle: async () => ({ data: current }) };
  mocks.client.mockResolvedValue({ from: () => read, storage: { from: () => db } });
  await cancelDocumentReplacement("one", "stale");
  await expect(finalizeDocumentReplacement("one", "stale")).rejects.toThrow(/substituição/i);
  expect(db.remove).not.toHaveBeenCalled();
  expect(db.download).not.toHaveBeenCalled();
});

it("contabiliza uma interrupção de rede e libera a referência para tentar novamente", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const rpc = vi.fn().mockResolvedValueOnce({ data: [
    { queue_id: "item", storage_bucket: "member-documents", storage_path: "private" },
    { queue_id: "another", storage_bucket: "member-documents", storage_path: "second" },
  ] }).mockResolvedValueOnce({ error: null }).mockRejectedValueOnce(new Error("lost"));
  const remove = vi.fn().mockRejectedValueOnce(new Error("private")).mockResolvedValueOnce({ error: null });
  mocks.admin.mockReturnValue({ rpc, storage: { from: () => ({ remove }) } });
  expect(await cleanupStaleAdministrativeUploads()).toEqual({ disabled: false, processed: 0, failed: 2 });
  expect(rpc).toHaveBeenCalledWith("record_administrative_document_cleanup_attempt", {
    p_queue_id: "item", p_succeeded: false, p_error_code: "STORAGE_REMOVE_FAILED",
  });
  expect(JSON.stringify(log.mock.calls)).not.toContain("private");
});
