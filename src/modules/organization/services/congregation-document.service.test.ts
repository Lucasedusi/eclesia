import { createClient } from "@supabase/supabase-js";
import { expect, it, vi } from "vitest";
import { finalizeCongregationDocumentUpload } from "./congregation-document.service";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";

const mocks = vi.hoisted(() => ({ client: vi.fn(), admin: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.client }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.admin }));
vi.mock("@/modules/auth/services/access-context.service", () => ({
  requireAccessContext: async () => ({
    access: { role: "ADMIN", scope: "CHURCH" }, church: { id: "church" },
    profile: { id: "profile" }, permissions: Object.values(PERMISSIONS),
  }),
}));

it("não descarta o arquivo quando outra confirmação já ativou o documento", async () => {
  const methods: string[] = [];
  const client = createClient("https://local.test", "test", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (request, init) => {
      const url = new URL(String(request));
      const method = init?.method ?? "GET";
      methods.push(method);
      if (url.pathname.includes("/storage/")) return new Response("%PDF-1.5");
      if (method === "PATCH") return Response.json([], { headers: { "Content-Range": "*/0" } });
      if (url.pathname.endsWith("/congregations")) return Response.json([{ id: "unit" }]);
      return Response.json([{ id: "doc", congregation_id: "unit", storage_bucket: "congregation-documents",
        storage_path: "church/unit/doc/doc.pdf", original_file_name: "doc.pdf", file_size: 8 }]);
    } },
  });
  mocks.client.mockResolvedValue(client);
  mocks.admin.mockReturnValue(client);
  await expect(finalizeCongregationDocumentUpload("doc", "unit")).rejects.toThrow();
  expect(methods).toContain("PATCH");
  expect(methods).not.toContain("DELETE");
});
