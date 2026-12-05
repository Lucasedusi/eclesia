import { beforeEach, expect, it, vi } from "vitest";
import { refresh, revalidatePath } from "next/cache";
import { initialMemberFormData } from "../constants/member-form-options";
import { createMemberAction, updateMemberAction } from "./member-form.actions";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: () => ({ rpc }) }));
vi.mock("@/modules/auth/services/access-context.service", () => ({
  requireAccessContext: async () => ({ church: { id: "church" }, access: { id: "access" }, permissions: ["members.create", "members.update"] }),
}));

const member = { ...initialMemberFormData, full_name: "Cadastro de teste", congregation_id: "unit" };

beforeEach(() => vi.clearAllMocks());

it("deixa a navegação carregar a lista após salvar sem atualizar a rota do formulário", async () => {
  rpc.mockResolvedValue({ data: [{ member_id: "member" }], error: null });
  expect(await createMemberAction(member, "access")).toMatchObject({ success: true, memberId: "member" });
  expect(refresh).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
});

it("mantém o formulário quando a gravação falha", async () => {
  rpc.mockResolvedValue({ data: null, error: { code: "23505" } });
  expect(await createMemberAction(member, "access")).toMatchObject({ success: false });
  expect(refresh).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
});

it("salva a edição com a versão recebida e deixa a navegação atualizar a lista", async () => {
  const expectedVersion = "2026-12-01T10:00:00Z";
  const savedVersion = "2026-12-01T11:00:00Z";
  rpc.mockResolvedValue({ data: savedVersion, error: null });
  expect(await updateMemberAction("member", expectedVersion, member)).toMatchObject({
    success: true, memberId: "member", updatedAt: savedVersion,
  });
  expect(rpc).toHaveBeenCalledExactlyOnceWith("update_member_atomic", {
    p_member_id: "member", p_expected_updated_at: expectedVersion, p_payload: expect.objectContaining({ full_name: member.full_name }),
  });
  expect(refresh).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
});

it("informa o conflito quando outro usuário já salvou uma edição mais recente", async () => {
  rpc.mockResolvedValue({ data: null, error: { message: "MEMBER_CONFLICT" } });
  expect(await updateMemberAction("member", "2026-12-01T10:00:00Z", member)).toMatchObject({
    success: false, message: expect.stringContaining("alterado por outra pessoa"),
  });
  expect(refresh).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
});
