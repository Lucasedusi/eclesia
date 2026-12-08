import { beforeEach, expect, it, vi } from "vitest";
import { updateChurchSettingsAction } from "./church-settings.actions";

const mocks = vi.hoisted(() => ({ context: vi.fn(), rpc: vi.fn(), refresh: vi.fn() }));
vi.mock("../services/access-context.service", () => ({ requireAccessContext: mocks.context }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc: mocks.rpc }) }));
vi.mock("next/cache", () => ({ refresh: mocks.refresh }));

function save(values: Record<string, string>, access = "selected") {
  const form = new FormData();
  for (const [name, value] of Object.entries(values)) form.set(name, value);
  return updateChurchSettingsAction(access, form);
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.context.mockResolvedValue({ church: { id: "church" }, access: { id: "selected" }, permissions: ["settings.view", "settings.update"] });
  mocks.rpc.mockResolvedValue({ data: true, error: null });
});

it("sends only the changed preferences with the authenticated context", async () => {
  await expect(save({ member_code_padding: "5" })).resolves.toMatchObject({ status: "success" });
  expect(mocks.refresh).toHaveBeenCalledTimes(1);
  expect(mocks.context).toHaveBeenCalledWith("settings.view");
  expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("update_church_settings", {
    p_church_id: "church", p_access_id: "selected", p_changes: { member_code_padding: 5 },
  });
});
it("rejects a mixed request when one group is read-only", async () => {
  await expect(save({ name: "Novo nome", member_code_prefix: "MEM" })).resolves.toMatchObject({ status: "error" });
  expect(mocks.rpc).not.toHaveBeenCalled();
  expect(mocks.refresh).not.toHaveBeenCalled();
});
it("rejects an old form after switching access", async () => {
  await expect(save({ member_code_prefix: "MEM" }, "previous")).resolves.toMatchObject({ status: "error" });
  expect(mocks.rpc).not.toHaveBeenCalled();
  expect(mocks.refresh).not.toHaveBeenCalled();
});
it.each([{}, { member_code_padding: "" }, { member_code_next_number: "3" }, { member_code_prefix: "A!" }])(
  "rejects an empty or invalid patch", async values => {
    await expect(save(values as Record<string, string>)).resolves.toMatchObject({ status: "error" });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
  },
);
it.each([{ data: false, error: null }, { data: null, error: { code: "P0002" } }])(
  "only confirms a committed change", async reply => {
    mocks.rpc.mockResolvedValue(reply);
    await expect(save({ member_code_prefix: "ABC" })).resolves.toMatchObject({ status: "error" });
    expect(mocks.refresh).not.toHaveBeenCalled();
  },
);
