import { beforeEach, expect, it, vi } from "vitest";
import { getAuditLogs } from "./audit.service";

vi.mock("server-only", () => ({}));
const { from, authorize } = vi.hoisted(() => ({ from: vi.fn(), authorize: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from }) }));
vi.mock("@/modules/auth/services/access-context.service", () => ({ requireAccessContext: authorize }));

const timestamp = "2026-12-10T17:04:51.123456+00:00";
const id = (value: number) => `11111111-aaaa-4444-8888-${String(value).padStart(12, "0")}`;
function prepare(ids: number[]) {
  const query = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(), gte: vi.fn().mockReturnThis(), or: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue({
      data: ids.map(value => ({
        id: id(value), module: "Acessos", action: "Atualização", severity: "INFO", created_at: timestamp,
        old_values: { private: true }, metadata: "private",
      })), error: null,
    }),
  };
  from.mockReturnValue(query);
  return query;
}
beforeEach(() => {
  vi.resetAllMocks();
  authorize.mockResolvedValue({ church: { id: "active-church" } });
});

it("returns only the visible fields from 20 logs, using one extra row to detect older records", async () => {
  const query = prepare(Array.from({ length: 21 }, (_, i) => 41 - i));
  const page = await getAuditLogs({});
  expect(authorize).toHaveBeenCalledWith("audit.view");
  expect(from).toHaveBeenCalledExactlyOnceWith("audit_logs");
  expect(query.eq).toHaveBeenCalledWith("church_id", "active-church");
  expect(query.select).toHaveBeenCalledExactlyOnceWith("id, actor_email, module, action, entity_label, entity_type, description, severity, created_at");
  expect(query.order.mock.calls).toEqual([["created_at", { ascending: false }], ["id", { ascending: false }]]);
  expect(query.limit).toHaveBeenCalledExactlyOnceWith(21);
  expect(page?.items).toHaveLength(20);
  expect(page?.items[0]).toEqual({
    id: id(41), actor: "Rotina do sistema", entity: "—", description: "Ação registrada pelo sistema.",
    module: "Acessos", action: "Atualização", severity: "INFO", createdAt: timestamp,
  });
  expect(page?.previous).toBeNull();
  expect(page?.next).toBe(`${timestamp}_${id(22)}`);
});

it("breaks ties by UUID with microsecond precision and reverses only the visible rows when navigating back", async () => {
  const older = prepare(Array.from({ length: 20 }, (_, i) => 20 - i));
  const last = await getAuditLogs({ antes: `${timestamp}_${id(21)}` });
  expect(older.lte).toHaveBeenCalledWith("created_at", timestamp);
  expect(older.or).toHaveBeenCalledWith(`created_at.lt.${timestamp},and(created_at.eq.${timestamp},id.lt.${id(21)})`);
  expect(last?.next).toBeNull();
  expect(last?.previous).toBe(`${timestamp}_${id(20)}`);

  const newer = prepare(Array.from({ length: 21 }, (_, i) => i + 21));
  const middle = await getAuditLogs({ depois: last!.previous! });
  expect(newer.gte).toHaveBeenCalledWith("created_at", timestamp);
  expect(newer.or).toHaveBeenCalledWith(`created_at.gt.${timestamp},and(created_at.eq.${timestamp},id.gt.${id(20)})`);
  expect(newer.order.mock.calls).toEqual([["created_at", { ascending: true }], ["id", { ascending: true }]]);
  expect(middle?.items.map(item => item.id)).toEqual(Array.from({ length: 20 }, (_, i) => id(40 - i)));
  expect(middle?.previous).toBe(`${timestamp}_${id(40)}`);
  expect(middle?.next).toBe(`${timestamp}_${id(21)}`);

  prepare([41]);
  const first = await getAuditLogs({ depois: middle!.previous! });
  expect(first?.previous).toBeNull();
  expect(first?.next).toBe(`${timestamp}_${id(41)}`);
});

it.each([
  { antes: "bad_date" }, { depois: `${timestamp}_${id(1)},module.eq.nonempty` },
  { antes: [`${timestamp}_${id(1)}`] }, { antes: `${timestamp}_${id(1)}`, depois: `${timestamp}_${id(2)}` },
])("discards ambiguous or unsafe query parameters before building a PostgREST filter", async params => {
  const query = prepare([]);
  const page = await getAuditLogs(params);
  expect(query.or).not.toHaveBeenCalled();
  expect(page).toEqual({ items: [], next: null, previous: null, hasCursor: false });
});

it("distinguishes an empty page from a failed read and preserves authorization errors", async () => {
  const query = prepare([]);
  expect(await getAuditLogs({ antes: `${timestamp}_${id(5)}` })).toEqual({ items: [], next: null, previous: null, hasCursor: true });
  query.limit.mockResolvedValueOnce({ error: { message: "private" }, data: null });
  expect(await getAuditLogs({})).toBeNull();
  authorize.mockRejectedValueOnce(new Error("forbidden"));
  await expect(getAuditLogs({})).rejects.toThrow("forbidden");
  expect(from).toHaveBeenCalledTimes(2);
});
