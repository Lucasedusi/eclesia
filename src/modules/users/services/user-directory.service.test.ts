import { beforeEach, expect, it, vi } from "vitest";
import { DIRECTORY_PAGE_SIZE, EMPTY_DIRECTORY_FILTERS } from "../types/user-management.types";
import { getAccessPage, getAccessTotals } from "./user-directory.service";

vi.mock("server-only", () => ({}));
const { from, admin, authorize } = vi.hoisted(() => ({ from: vi.fn(), admin: vi.fn(), authorize: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: admin }));
vi.mock("@/modules/auth/services/access-context.service", () => ({ requireAccessContext: authorize }));

function prepare(matches: { id: string }[]) {
  const profiles = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(), limit: vi.fn().mockResolvedValue({ data: matches, error: null }),
  };
  const accesses = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(), or: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
    range: vi.fn().mockResolvedValue({ data: [], error: null }),
  };
  from.mockImplementation(table => table === "profiles" ? profiles : accesses);
  return { profiles, accesses };
}

function context(role: string, scope: string, churchId = "church") {
  return { church: { id: churchId }, access: { role, scope, status: "ACTIVE", churchId } };
}
beforeEach(() => {
  vi.resetAllMocks();
  authorize.mockResolvedValue(context("SECRETARY", "CHURCH"));
});
const search = { ...EMPTY_DIRECTORY_FILTERS, query: "silva" };

it("avoids the access scan when no profile matches in the active church", async () => {
  const { profiles } = prepare([]);
  expect(await getAccessPage("church", search, 0)).toEqual({ items: [], next: null });
  expect(from).toHaveBeenCalledTimes(1);
  expect(profiles.eq).toHaveBeenCalledWith("links.church_id", "church");
  expect(profiles.is).toHaveBeenCalledWith("links.deleted_at", null);
});

it("restricts access rows to the matching profiles for a selective search", async () => {
  const { accesses } = prepare([{ id: "one" }, { id: "two" }]);
  await getAccessPage("church", search, 0);
  expect(accesses.in).toHaveBeenCalledWith("profile_id", ["one", "two"]);
  expect(accesses.eq).toHaveBeenCalledWith("church_id", "church");
});

it("searches the entire directory when the profile shortlist overflows", async () => {
  const matches = Array.from({ length: DIRECTORY_PAGE_SIZE + 1 }, (_, i) => ({ id: String(i) }));
  const { accesses } = prepare(matches);
  await getAccessPage("church", search, 20);
  expect(accesses.in).not.toHaveBeenCalledWith("profile_id", expect.anything());
  expect(accesses.or).toHaveBeenCalledWith(expect.stringContaining("silva"), { referencedTable: "profiles" });
  expect(accesses.range).toHaveBeenCalledWith(20, 40);
  expect(admin).not.toHaveBeenCalled();
});

it("hydrates the administrator's page IDs only through the authenticated client", async () => {
  const { accesses } = prepare([]);
  authorize.mockResolvedValue(context("ADMIN", "CHURCH"));
  const candidates = { ...accesses, range: vi.fn().mockResolvedValue({ data: [{ id: "one" }], error: null }) };
  admin.mockReturnValue({ from: () => candidates });
  await getAccessPage("church", EMPTY_DIRECTORY_FILTERS, 20);
  expect(authorize).toHaveBeenCalledWith("users.view");
  expect(candidates.range).toHaveBeenCalledWith(20, 40);
  expect(accesses.in).toHaveBeenCalledWith("id", ["one"]);
  expect(accesses.range).toHaveBeenCalledWith(0, 0);
  expect(from).toHaveBeenCalledWith("user_church_access");
});

it("rejects another church and keeps congregation-scoped reads under RLS", async () => {
  prepare([]);
  authorize.mockResolvedValue(context("ADMIN", "CHURCH", "other"));
  await expect(getAccessTotals("church")).rejects.toThrow("USER_DIRECTORY_UNAVAILABLE");
  authorize.mockResolvedValue(context("ADMIN", "CONGREGATION"));
  await getAccessPage("church", EMPTY_DIRECTORY_FILTERS, 0);
  expect(admin).not.toHaveBeenCalled();
});
