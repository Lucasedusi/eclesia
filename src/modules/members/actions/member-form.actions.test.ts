import { beforeEach, expect, it, vi } from "vitest";
import { refresh, revalidatePath } from "next/cache";
import { initialMemberFormData } from "../constants/member-form-options";
import { memberEditSubmission } from "../utils/member-form-options";
import { checkMemberCreationAction, createMemberAction, updateMemberAction } from "./member-form.actions";

const rpc = vi.hoisted(() => vi.fn());
const permissions = ["members.create", "members.update", "members.manage_sensitive_identity", "members.edit_pastoral_notes"];
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: () => ({ rpc }) }));
vi.mock("@/modules/auth/services/access-context.service", () => ({
  requireAccessContext: async () => ({ church: { id: "church" }, access: { id: "access" }, permissions }),
}));

const requestId = crypto.randomUUID();
const member = { ...initialMemberFormData, full_name: "Cadastro de teste", congregation_id: "unit" };

beforeEach(() => vi.clearAllMocks());

it("deixa a navegação carregar a lista após salvar sem atualizar a rota do formulário", async () => {
  rpc.mockResolvedValue({ data: [{ member_id: "member" }], error: null });
  expect(await createMemberAction(member, "access", requestId)).toMatchObject({ success: true, memberId: "member" });
  expect(refresh).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
});

it("mantém o formulário quando a gravação falha", async () => {
  rpc.mockResolvedValue({ data: null, error: { code: "23505" } });
  expect(await createMemberAction(member, "access", requestId)).toMatchObject({ success: false });
  expect(refresh).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
});

it("salva a edição com a versão recebida e deixa a navegação atualizar a lista", async () => {
  const expectedVersion = "2026-12-01T10:00:00Z";
  const savedVersion = "2026-12-01T11:00:00Z";
  rpc.mockResolvedValue({ data: savedVersion, error: null });
  expect(await updateMemberAction("member", expectedVersion, member, "access")).toMatchObject({
    success: true, memberId: "member", updatedAt: savedVersion,
  });
  expect(rpc).toHaveBeenCalledExactlyOnceWith("update_member_form", {
    p_church_id: "church", p_member_id: "member", p_expected_updated_at: expectedVersion, p_payload: expect.objectContaining({ full_name: member.full_name }),
  });
  expect(refresh).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
});

it("informa o conflito quando outro usuário já salvou uma edição mais recente", async () => {
  rpc.mockResolvedValue({ data: null, error: { message: "MEMBER_CONFLICT" } });
  expect(await updateMemberAction("member", "2026-12-01T10:00:00Z", member, "access")).toMatchObject({
    success: false, message: expect.stringContaining("alterado por outra pessoa"),
  });
  expect(refresh).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
});

it("omite dados protegidos inalterados e permite apagar os que foram alterados", async () => {
  const original = { ...member, rg: "Documento", pastoral_notes: "Nota" };
  const edit = memberEditSubmission({ ...original, full_name: "Nome atualizado" }, original);
  expect(edit).not.toHaveProperty("rg");
  expect(edit).not.toHaveProperty("pastoral_notes");
  rpc.mockResolvedValue({ data: "version", error: null });
  await updateMemberAction("member", "version", edit, "access");
  const payload = rpc.mock.calls[0][1].p_payload;
  for (const key of ["cpf", "rg", "issuing_agency", "pastoral_notes", "main_role_id"]) {
    expect(payload).not.toHaveProperty(key);
  }
  await updateMemberAction("member", "version", memberEditSubmission(member, original), "access");
  expect(rpc.mock.calls[1][1].p_payload).toMatchObject({ cpf: "", rg: "", issuing_agency: "", pastoral_notes: "" });
});

it("impede que um formulário aberto em outro vínculo salve dados", async () => {
  expect(await updateMemberAction("member", "version", member, "other")).toMatchObject({ success: false });
  expect(rpc).not.toHaveBeenCalled();
});

it("recusa um bloco parcial de identidade sem sobrescrever seus demais campos", async () => {
  const data = memberEditSubmission(member, member);
  expect(await updateMemberAction("member", "version", { ...data, rg: "Novo" }, "access")).toMatchObject({ success: false });
  expect(rpc).not.toHaveBeenCalled();
});

it("reutiliza a intenção na gravação e confere o recibo sem enviar a ficha de novo", async () => {
  rpc.mockResolvedValue({ data: [{ member_id: "member" }], error: null });
  await createMemberAction(member, "access", requestId);
  expect(rpc).toHaveBeenCalledWith("save_member_creation", {
    p_church_id: "church", p_access_id: "access", p_request_id: requestId,
    p_payload: expect.objectContaining({ full_name: member.full_name }),
  });
  expect(await checkMemberCreationAction("access", requestId)).toBe("confirmed");
  expect(rpc).toHaveBeenLastCalledWith("save_member_creation", {
    p_church_id: "church", p_access_id: "access", p_request_id: requestId,
  });
});

it("recusa chaves inválidas e troca de vínculo antes da RPC", async () => {
  expect((await createMemberAction(member, "access", "invalid")).success).toBe(false);
  expect(await checkMemberCreationAction("other", requestId)).toBe("unknown");
  expect(rpc).not.toHaveBeenCalled();
});

it("não apresenta sucesso sem recibo do banco", async () => {
  rpc.mockResolvedValue({ data: [], error: null });
  expect((await createMemberAction(member, "access", requestId)).success).toBe(false);
  expect(await checkMemberCreationAction("access", requestId)).toBe("missing");
  rpc.mockResolvedValue({ data: null, error: { message: "internal" } });
  expect(await checkMemberCreationAction("access", requestId)).toBe("unknown");
});
