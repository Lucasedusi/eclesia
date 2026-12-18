import { beforeEach, expect, it, vi } from "vitest";
import { cancelInvitationAction } from "./user-management.actions";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { INITIAL_ACTION_STATE } from "@/modules/auth/types/auth.types";

const mock = vi.hoisted(() => ({ rpc: vi.fn(), query: vi.fn(), access: vi.fn(), invalidate: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mock.invalidate }));
vi.mock("@/modules/auth/services/access-context.service", () => ({ requireAccessContext: mock.access }));
vi.mock("@/lib/supabase/server", () => ({ createClient: () => ({ rpc: mock.rpc, from: mock.query }) }));

const form = new FormData();
const id = crypto.randomUUID();
form.set("invitationId", id);
function row(status: string | null) {
  const statement = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: status ? { id, status } : null, error: null }) };
  mock.query.mockReturnValueOnce(statement);
  return statement;
}
beforeEach(() => {
  vi.resetAllMocks();
  mock.access.mockResolvedValue({ church: { id: "active" } });
});

it("confere a igreja e não cancela convite alheio", async () => {
  const lookup = row(null);
  expect((await cancelInvitationAction(INITIAL_ACTION_STATE, form)).status).toBe("error");
  expect(mock.access).toHaveBeenCalledWith(PERMISSIONS.usersInvite);
  expect(lookup.eq).toHaveBeenCalledWith("church_id", "active");
  expect(mock.rpc).not.toHaveBeenCalled();
});

it.each(["ACCEPTED", "PENDING", "CANCELLED"])("confere o resultado da RPC com situação %s", async status => {
  row("PENDING");
  const verify = row(status);
  mock.rpc.mockResolvedValue({ error: { message: "internal" } });
  const result = await cancelInvitationAction(INITIAL_ACTION_STATE, form);
  expect(result.status).toBe(status === "CANCELLED" ? "success" : "error");
  expect(result.message).not.toContain("internal");
  expect(mock.rpc).toHaveBeenCalledOnce();
  expect(verify.eq).toHaveBeenCalledWith("church_id", "active");
  expect(mock.invalidate).toHaveBeenCalledWith("/usuarios");
});
