import { beforeEach, expect, it, vi } from "vitest";
import { refresh, revalidatePath } from "next/cache";
import { initialMemberFormData } from "../constants/member-form-options";
import { createMemberAction } from "./member-form.actions";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: () => ({ rpc }) }));
vi.mock("@/modules/auth/services/access-context.service", () => ({
  requireAccessContext: async () => ({ church: { id: "church" }, access: { id: "access" }, permissions: ["members.create"] }),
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
