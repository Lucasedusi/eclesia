import { beforeEach, expect, it, vi } from "vitest";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { FINANCE_PERMISSIONS } from "../constants/finance-permissions";
import { financeContextForAccess, requireFinanceContext } from "./finance-access.service";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), access: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => mocks }));
vi.mock("@/modules/auth/services/access-context.service", () => ({
  requireAccessContext: mocks.access,
}));

const auth = {
  church: { id: "church" },
  profile: { status: "ACTIVE" },
  access: { status: "ACTIVE", scope: "CHURCH", role: "ADMIN" },
  permissions: [FINANCE_PERMISSIONS.view],
} as AuthContext;
const request = {
  permission: FINANCE_PERMISSIONS.view,
  congregationId: "30000000-0000-4000-8000-000000000001",
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.access.mockResolvedValue(auth);
  mocks.rpc.mockResolvedValue({
    data: [{ id: request.congregationId, capabilities: { view: true } }],
    error: null,
  });
});

it("uses the resolved session and checks the unit grant in the active church", async () => {
  const context = await financeContextForAccess(auth, request);
  expect(context.auth).toBe(auth);
  expect(context.congregationId).toBe(request.congregationId);
  expect(mocks.access).not.toHaveBeenCalled();
  expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("list_finance_units", {
    p_church_id: auth.church.id,
  });
});

it("still authenticates callers without an existing context", async () => {
  await requireFinanceContext(request);
  expect(mocks.access).toHaveBeenCalledExactlyOnceWith(request.permission);
});

it("rejects missing permissions before consulting units", async () => {
  await expect(financeContextForAccess({ ...auth, permissions: [] }, request))
    .rejects.toThrow("FORBIDDEN");
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it("rejects another unit, inactive access and revoked unit capabilities", async () => {
  await expect(financeContextForAccess(auth, {
    ...request, congregationId: "30000000-0000-4000-8000-000000000002",
  })).rejects.toThrow("FORBIDDEN");
  await expect(financeContextForAccess({
    ...auth, access: { ...auth.access, status: "INACTIVE" },
  }, request)).rejects.toThrow("FORBIDDEN");
  mocks.rpc.mockResolvedValueOnce({
    data: [{ id: request.congregationId, capabilities: { view: false } }],
    error: null,
  });
  await expect(financeContextForAccess(auth, request)).rejects.toThrow("FORBIDDEN");
});
