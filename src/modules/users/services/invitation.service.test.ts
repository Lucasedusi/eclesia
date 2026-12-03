import { expect, it, vi } from "vitest";
import { resolveInvitationAccount, type InvitationDetails } from "./invitation.service";

const admin = vi.hoisted(() => ({
  lookup: vi.fn(),
  filterArchive: vi.fn(),
  getUserById: vi.fn(async () => ({ data: { user: { user_metadata: { account_origin: "INVITATION" } } } })),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => {
      const query = { select: () => query, eq: () => query, is: (name: string, value: null) => { admin.filterArchive(name, value); return query; }, maybeSingle: admin.lookup };
      return query;
    },
    auth: { admin: { getUserById: admin.getUserById } },
  }),
}));
const invitation: InvitationDetails = {
  id: "invitation", churchId: "church", churchName: "Igreja", invitedName: "Pessoa",
  email: "fixture@example.invalid", scope: "CHURCH", role: "VIEWER", expiresAt: "",
};

it("conta de convite legado precisa usar a senha existente", async () => {
  admin.lookup.mockResolvedValue({ data: { id: "profile", status: "ACTIVE" }, error: null });
  expect(await resolveInvitationAccount(invitation)).toEqual({ mode: "SIGN_IN", userId: "profile" });
  expect(admin.filterArchive).toHaveBeenCalledWith("deleted_at", null);
});

it("uma falha de consulta não habilita criação de conta", async () => {
  admin.lookup.mockResolvedValue({ data: null, error: { code: "unavailable" } });
  expect(await resolveInvitationAccount(invitation)).toEqual({ mode: "UNAVAILABLE" });
});
