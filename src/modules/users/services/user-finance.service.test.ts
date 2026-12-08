import { beforeEach, expect, it, vi } from "vitest";
import type { AuthContext } from "@/modules/auth/types/auth.types";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ units: vi.fn(), admin: vi.fn() }));
vi.mock("@/modules/finance/services/finance-access.service", () => ({ listFinanceUnits: mocks.units }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.admin }));
import { getUserFinanceAssignment } from "./user-finance.service";

const auth = { church: { id: "church-a" }, permissions: ["users.view", "finance.settings.manage"] } as AuthContext;
const units = [{ id: "unit-a", name: "A", capabilities: { manageSettings: true } }];
function lookup(data: object | null) {
  const query = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data, error: null }),
  };
  mocks.admin.mockReturnValue({ from: vi.fn(() => query) });
  mocks.units.mockResolvedValue(units);
  return query;
}
beforeEach(() => vi.resetAllMocks());
it.each([["users.view"], ["finance.settings.manage"]])("requires both workspace permissions before reading an assignment (%s)", async permission => {
  expect(await getUserFinanceAssignment({ ...auth, permissions: [permission] }, "access-a")).toBeNull();
  expect(mocks.units).not.toHaveBeenCalled();
  expect(mocks.admin).not.toHaveBeenCalled();
});
it("requires an authorized settings unit before accessing the protected assignment", async () => {
  mocks.units.mockResolvedValue([{ id: "unit-a", capabilities: { manageSettings: false } }]);
  expect(await getUserFinanceAssignment(auth, "access-a")).toBeNull();
  expect(mocks.admin).not.toHaveBeenCalled();
});
it("reads only the requested eligible church-wide access, active profile and live assignment", async () => {
  const query = lookup({ id: "access-a", assignment: [{ congregation_id: "unit-a" }] });
  expect(await getUserFinanceAssignment(auth, "access-a")).toEqual({
    authorizationUnitId: "unit-a", assignment: { accessId: "access-a", unitId: "unit-a", units: [{ id: "unit-a", name: "A" }] },
  });
  for (const [column, value] of [["church_id", "church-a"], ["id", "access-a"], ["access_scope", "CHURCH"], ["status", "ACTIVE"],
    ["profile.status", "ACTIVE"], ["assignment.church_id", "church-a"]]) expect(query.eq).toHaveBeenCalledWith(column, value);
  for (const column of ["deleted_at", "profile.deleted_at", "assignment.deleted_at"]) expect(query.is).toHaveBeenCalledWith(column, null);
  expect(query.in).toHaveBeenCalledWith("role", ["SECRETARY", "TREASURER", "VIEWER"]);
});
it("keeps an eligible unassigned access editable and omits an ineligible target", async () => {
  lookup({ id: "access-a", assignment: [] });
  expect((await getUserFinanceAssignment(auth, "access-a"))?.assignment.unitId).toBeNull();
  lookup(null);
  expect(await getUserFinanceAssignment(auth, "foreign-or-ineligible")).toBeNull();
});
