import { beforeEach, expect, it, vi } from "vitest";
import type { AuthContext } from "@/modules/auth/types/auth.types";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ createClient: vi.fn(), finance: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("./user-finance.service", () => ({ getUserFinanceAssignment: mocks.finance }));
import { getAccessDetails } from "./user-management.service";

function auth(...permissions: string[]) {
  return { church: { id: "church-a" }, permissions: ["users.view", ...permissions] } as AuthContext;
}
function database(row: object | null) {
  const query = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: row, error: null }),
    range: vi.fn().mockResolvedValue({ data: [], error: null }),
  };
  const from = vi.fn(() => query);
  mocks.createClient.mockResolvedValue({ from });
  return { query, from };
}
beforeEach(() => vi.resetAllMocks());

it("rejects a view-only editor request before reading private details", async () => {
  await expect(getAccessDetails(auth(), "access")).rejects.toThrow("ACCESS_DETAILS_UNAVAILABLE");
  expect(mocks.createClient).not.toHaveBeenCalled();
});

it("requires a live access from the active church before loading editor options", async () => {
  const { query, from } = database(null);
  await expect(getAccessDetails(auth("users.update_access"), "access")).rejects.toThrow();
  expect(query.eq).toHaveBeenCalledWith("church_id", "church-a");
  expect(query.eq).toHaveBeenCalledWith("id", "access");
  expect(query.is).toHaveBeenCalledWith("deleted_at", null);
  expect(from).toHaveBeenCalledTimes(1);
});

it("keeps permissions editable when finance fails and omits access-administration notes", async () => {
  const { from } = database({ id: "access", profile_id: "profile", role: "TREASURER", access_scope: "CHURCH",
    status: "ACTIVE", congregation_id: null, notes: "Restricted" });
  mocks.finance.mockRejectedValue(new Error("UNAVAILABLE"));
  const details = await getAccessDetails(auth("users.manage_permissions", "finance.settings.manage"), "access");
  expect(details).toMatchObject({ notes: null, accessIds: [], canUpdateAccess: false, canManagePermissions: true });
  expect(await details.finance).toBe("unavailable");
  expect(from).not.toHaveBeenCalledWith("congregations");
});

it("returns the editable fields while the eligible financial lookup is still pending", async () => {
  database({ id: "access", profile_id: "profile", role: "TREASURER", access_scope: "CHURCH",
    status: "ACTIVE", congregation_id: null, notes: "Local note" });
  let finish!: (value: null) => void;
  mocks.finance.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  const loading = getAccessDetails(auth("users.update_access", "finance.settings.manage"), "access");
  try {
    const details = await Promise.race([loading, new Promise<null>(resolve => setTimeout(() => resolve(null), 75))]);
    expect(details?.notes).toBe("Local note");
    expect(details?.finance).toBeInstanceOf(Promise);
  } finally { finish(null); }
});
