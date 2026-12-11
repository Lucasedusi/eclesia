import { beforeEach, expect, it, vi } from "vitest";
import { ACCESS_ROLES, ACCESS_SCOPES } from "@/modules/auth/types/auth.types";
import { DIRECTORY_PAGE_SIZE, EMPTY_DIRECTORY_FILTERS } from "../types/user-management.types";
import { profileSearch } from "../utils/user-directory";
import { getAccessPage, getAccessTotals } from "./user-directory.service";

vi.mock("server-only", () => ({}));
const { from, rpc, admin, authorize } = vi.hoisted(() => ({
  from: vi.fn(), rpc: vi.fn(), admin: vi.fn(), authorize: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from, rpc }) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: admin }));
vi.mock("@/modules/auth/services/access-context.service", () => ({ requireAccessContext: authorize }));

function prepare(rows: object[] = []) {
  const query = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(), or: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
    range: vi.fn().mockResolvedValue({ data: rows, error: null }),
  };
  from.mockReturnValue(query);
  return query;
}

function context(role: string, churchId = "church") {
  return { church: { id: churchId }, access: { role, scope: "CHURCH", status: "ACTIVE", churchId } };
}
const row = {
  id: "one", profile_id: "profile", profiles: { full_name: "Nome", email: "nome@example.invalid" },
  role: "SECRETARY", status: "ACTIVE", access_scope: "CHURCH", notes: "private",
};
beforeEach(() => {
  vi.resetAllMocks();
  authorize.mockResolvedValue(context("ADMIN"));
});

it.each(["ADMIN", "SECRETARY"])("reads an ordered, tenant-scoped %s page in one authenticated query", async role => {
  const query = prepare(Array.from({ length: DIRECTORY_PAGE_SIZE + 1 }, (_, index) => ({ ...row, id: String(index) })));
  authorize.mockResolvedValue(context(role));
  const page = await getAccessPage("church", EMPTY_DIRECTORY_FILTERS, 20);
  expect(authorize).toHaveBeenCalledWith("users.view");
  expect(from).toHaveBeenCalledExactlyOnceWith("user_church_access");
  expect(admin).not.toHaveBeenCalled();
  expect(query.eq).toHaveBeenCalledWith("church_id", "church");
  expect(query.is).toHaveBeenCalledWith("deleted_at", null);
  expect(query.is).toHaveBeenCalledWith("profiles.deleted_at", null);
  expect(query.eq).toHaveBeenCalledWith("congregations.church_id", "church");
  expect(query.is).toHaveBeenCalledWith("congregations.deleted_at", null);
  expect(query.in).toHaveBeenCalledWith("role", ACCESS_ROLES);
  expect(query.in).toHaveBeenCalledWith("access_scope", ACCESS_SCOPES);
  expect(query.select.mock.calls[0][0]).not.toContain("notes");
  expect(query.order.mock.calls.flat()).toEqual(["profiles(full_name)", "profile_id", "role", "status", "created_at", "id"]);
  expect(query.range).toHaveBeenCalledWith(20, 40);
  expect(page.next).toBe(40);
  expect(page.items).toHaveLength(20);
  expect(page.items[0]).toEqual({
    id: "0", name: "Nome", email: "nome@example.invalid", role: "SECRETARY", scope: "CHURCH",
    status: "ACTIVE", targetName: "Toda a igreja",
  });
});

it("filters joined profiles, role and status before pagination without an ID shortlist", async () => {
  const query = prepare();
  const filters = { role: "VIEWER", status: "INACTIVE", query: 's,%"_*.' } as const;
  expect(await getAccessPage("church", filters, 80)).toEqual({ items: [], next: null });
  expect(from).toHaveBeenCalledExactlyOnceWith("user_church_access");
  expect(query.select).toHaveBeenCalledWith(expect.stringContaining("profiles!user_church_access_profile_id_fkey!inner"));
  expect(query.or).toHaveBeenCalledWith(profileSearch(filters.query), { referencedTable: "profiles" });
  expect(query.in).toHaveBeenCalledWith("role", ["VIEWER"]);
  expect(query.eq).toHaveBeenCalledWith("status", "INACTIVE");
  expect(query.range).toHaveBeenCalledWith(80, 100);
});

it("derives totals from a complete first page after grouping accountant units", async () => {
  const accountant = { ...row, role: "ACCOUNTANT", access_scope: "CONGREGATION" };
  prepare([{ ...accountant, congregations: { name: "Centro" } }, { ...accountant, id: "two", congregations: { name: "Norte" } },
    { ...row, id: "three", status: "INACTIVE" }]);
  const initial = await getAccessPage("church", EMPTY_DIRECTORY_FILTERS, 0);
  expect(initial.items[0].targetName).toBe("Centro, Norte");
  expect(await getAccessTotals("church", initial)).toEqual({ total: 2, active: 1 });
  expect(from).toHaveBeenCalledTimes(1);
  expect(rpc).not.toHaveBeenCalled();
});

it("loads both totals in one authenticated RPC when the first page is incomplete", async () => {
  rpc.mockReturnValue({ single: async () => ({ data: { total: 1038, active: 37 }, error: null }) });
  expect(await getAccessTotals("church", { items: [], next: 20 })).toEqual({ total: 1038, active: 37 });
  expect(rpc).toHaveBeenCalledExactlyOnceWith("get_user_access_totals", { p_church_id: "church" });
  expect(admin).not.toHaveBeenCalled();
  expect(from).not.toHaveBeenCalled();
});

it("rejects another church before accessing profiles or totals", async () => {
  authorize.mockResolvedValue(context("ADMIN", "other"));
  await expect(getAccessPage("church", { ...EMPTY_DIRECTORY_FILTERS, query: "nome" }, 0)).rejects.toThrow("USER_DIRECTORY_UNAVAILABLE");
  await expect(getAccessTotals("church")).rejects.toThrow("USER_DIRECTORY_UNAVAILABLE");
  expect(from).not.toHaveBeenCalled();
  expect(rpc).not.toHaveBeenCalled();
});

it("distinguishes end of list from errors and never exposes provider errors", async () => {
  const query = prepare();
  query.range.mockResolvedValueOnce({ error: { code: "PGRST103" } }).mockResolvedValueOnce({ error: { message: "internal" } });
  expect(await getAccessPage("church", EMPTY_DIRECTORY_FILTERS, 80)).toEqual({ items: [], next: null });
  await expect(getAccessPage("church", EMPTY_DIRECTORY_FILTERS, 0)).rejects.toThrow("USER_DIRECTORY_UNAVAILABLE");
  rpc.mockReturnValue({ single: async () => ({ data: null, error: { message: "internal" } }) });
  await expect(getAccessTotals("church")).rejects.toThrow("USER_COUNTS_UNAVAILABLE");
});
