import { createClient } from "@supabase/supabase-js";
import { beforeEach, expect, it, vi } from "vitest";
import { finalizeMemberDocumentUploadAction } from "./member-document.actions";

const mock = vi.hoisted(() => ({ client: vi.fn(), admin: vi.fn(), remove: vi.fn(), write: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mock.client }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mock.admin }));
vi.mock("@/modules/auth/services/access-context.service", () => ({
  requireAccessContext: async () => ({ church: { id: "church" }, profile: { id: "profile" }, permissions: [] }),
}));

const memberId = "10000000-0000-4000-8000-000000000001";
const uploadId = "20000000-0000-4000-8000-000000000001";
const path = `church/${memberId}/${uploadId}/${uploadId}.pdf`;
const input = { memberId, uploadId, path, type: "OTHER" as const, originalFileName: "file.pdf",
  title: "Teste", sensitive: false, description: "", fileSize: 8 };

beforeEach(() => {
  vi.resetAllMocks();
  mock.admin.mockReturnValue({ storage: { from: () => ({
    download: async () => ({ data: new Blob(["%PDF-1.5"]) }), remove: mock.remove,
  }) } });
});

function database(initial: string | null, lost = false) {
  let active = initial;
  const client = createClient("https://local.test", "test", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (request, init) => {
      const url = new URL(String(request));
      if (url.pathname.endsWith("/members")) return Response.json([{ id: memberId }]);
      if (init?.method === "POST" || init?.method === "PATCH") {
        mock.write(url.searchParams);
        if (init.method === "POST" && active) return Response.json({ code: "23505" }, { status: 409 });
        active = path;
        if (lost) return Response.json({}, { status: 503 });
        return Response.json([], { headers: { "Content-Range": "0-0/1" } });
      }
      const match = url.searchParams.get("storage_path");
      return Response.json(active && (!match || match === "eq." + active)
        ? [{ id: uploadId, member_id: memberId, storage_bucket: "member-documents", storage_path: active }] : []);
    } },
  });
  mock.client.mockResolvedValue(client);
  mock.remove.mockResolvedValue({ error: null });
}

it.each([undefined, uploadId])("preserva o arquivo ativo na repetição, com documento %s", async (documentId) => {
  database(path);
  const result = await finalizeMemberDocumentUploadAction({ ...input, documentId });
  expect(mock.remove).not.toHaveBeenCalled();
  expect(result.success).toBe(true);
  expect(mock.write).not.toHaveBeenCalled();
});

it("confere a gravação antes de compensar uma resposta perdida", async () => {
  database(null, true);
  expect((await finalizeMemberDocumentUploadAction(input)).success).toBe(true);
  expect(mock.remove).not.toHaveBeenCalled();
});

it("a remoção pendente não desfaz a troca nem apaga o sucessor", async () => {
  const old = `church/${memberId}/anterior/arquivo.pdf`;
  database(old);
  mock.remove.mockResolvedValue({ error: { statusCode: "503" } });
  const result = await finalizeMemberDocumentUploadAction({ ...input, documentId: uploadId });
  expect(result.success).toBe(true);
  expect(mock.write).toHaveBeenCalledTimes(1);
  expect(mock.write.mock.calls[0][0].get("storage_path")).toBe("eq." + old);
  expect(mock.remove).toHaveBeenCalledExactlyOnceWith([old]);
});
