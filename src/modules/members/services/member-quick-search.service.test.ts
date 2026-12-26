import { createClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { searchMembers } from "./member-quick-search.service";
import { quickSearchSchema } from "../validations/member-list.schemas";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ client: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.client }));

const context = {
  church: { id: "church" },
  access: { id: "access", churchId: "church", role: "VIEWER", scope: "CONGREGATION", congregationId: "unit" },
  permissions: [PERMISSIONS.membersViewBasic],
} as AuthContext;
const row = {
  id: "member", member_code: "01234", full_name: "Ana de Teste", member_status: "ACTIVE",
  congregations: { name: "Unidade" }, whatsapp: "11999998888",
  photos: [{ storage_path: "church/member/image.jpg" }],
};

function database(rows = [row]) {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json(rows));
  const client = createClient("http://localhost:54321", "test", { global: { fetch } });
  const sign = vi.fn(async (paths: string[]) => ({
    data: paths.map(path => ({ path, signedUrl: "https://example.invalid/photo" })), error: null,
  }));
  mocks.client.mockResolvedValue({ from: client.from.bind(client), storage: { from: () => ({ createSignedUrls: sign }) } });
  return { sign, params: () => new URL(String(fetch.mock.calls[0][0])).searchParams, fetch };
}

describe("pesquisa rápida de membros", () => {
  it("valida o mínimo depois de normalizar e rejeita filtros extras", () => {
    for (const search of ["", " An ", " *ab* ", "a".repeat(81)]) {
      expect(quickSearchSchema.safeParse({ search }).success).toBe(false);
    }
    expect(quickSearchSchema.safeParse({ search: "Ana", churchId: "another" }).success).toBe(false);
    expect(quickSearchSchema.parse({ search: "  Ana " })).toEqual({ search: "Ana" });
  });

  it("não pesquisa sem permissão, unidade válida ou termo suficiente", async () => {
    const { fetch } = database();
    for (const access of [
      { ...context, permissions: [] },
      { ...context, access: { ...context.access, congregationId: null } },
      { ...context, access: { ...context.access, churchId: "other" } },
      { ...context, access: { ...context.access, role: "ACCOUNTANT" as const } },
    ]) {
      expect(await searchMembers(access, "Ana")).toEqual([]);
    }
    expect(await searchMembers(context, "An")).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("restringe a leitura a cinco nomes ou matrículas no escopo sem consultar CPF, foto ou telefone do leitor", async () => {
    const { sign, params, fetch } = database();
    const items = await searchMembers(context, "01234");
    const query = params();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(query.get("limit")).toBe("5");
    expect(query.get("church_id")).toBe("eq.church");
    expect(query.get("congregation_id")).toBe("eq.unit");
    expect(query.get("deleted_at")).toBe("is.null");
    expect(query.get("select")).not.toMatch(/whatsapp|documents|identity/);
    expect(query.get("or")).toBe('(full_name.ilike."%01234%",member_code.ilike."%01234%")');
    expect(sign).not.toHaveBeenCalled();
    expect(items).toEqual([{
      id: "member", fullName: "Ana de Teste", congregationName: "Unidade", memberCode: "01234",
      memberStatus: "ACTIVE", photoUrl: null, whatsappUrl: null,
    }]);
  });

  it("assina em lote apenas imagens autorizadas e válidas da própria igreja e do membro", async () => {
    const { sign, params } = database([row, { ...row, id: "second", whatsapp: "123", photos: [{ storage_path: "church/second/b.jpg" }] },
      { ...row, id: "other" }, { ...row, photos: [{ storage_path: "another/member/image.jpg" }] }]);
    const full = { ...context, permissions: [...context.permissions, PERMISSIONS.membersViewFull, PERMISSIONS.membersViewSensitiveIdentity] };
    const items = await searchMembers(full, "01234");
    expect(params().get("select")).not.toContain("identity");
    expect(params().get("photos.document_type")).toBe("eq.PHOTO");
    expect(params().get("photos.is_sensitive")).toBe("eq.false");
    expect(params().get("photos.limit")).toBe("1");
    expect(sign).toHaveBeenCalledTimes(1);
    expect(sign).toHaveBeenCalledWith(["church/member/image.jpg", "church/second/b.jpg"], 60);
    expect(items.map(item => Boolean(item.photoUrl))).toEqual([true, true, false, false]);
    expect(items[0].whatsappUrl).toBe("https://wa.me/5511999998888");
    expect(items[1].whatsappUrl).toBeNull();
  });

  it("mantém os resultados disponíveis quando o armazenamento falha", async () => {
    const { sign } = database();
    sign.mockRejectedValueOnce(new Error("offline"));
    const result = await searchMembers({ ...context, permissions: [...context.permissions, PERMISSIONS.membersViewFull] }, "Ana");
    expect(result[0].photoUrl).toBeNull();
  });
});
