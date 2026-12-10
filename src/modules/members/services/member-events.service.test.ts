import { beforeEach, describe, expect, it, vi } from "vitest";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));

import { createMemberSheetReaders, getMemberEvents, getMemberHistory } from "./member.service";

const context = {
  church: { id: "church-1", name: "Igreja", logoUrl: null },
  profile: { id: "profile-1", fullName: "Usuário", displayName: "Usuário", email: "user@example.com", avatarUrl: null, status: "ACTIVE" },
  access: { id: "access-1", churchId: "church-1", role: "ADMIN", scope: "CHURCH", status: "ACTIVE", regionId: null, congregationId: null, ministryId: null },
  accesses: [],
  availableChurches: [],
  permissions: [PERMISSIONS.eventsView, PERMISSIONS.eventRegistrationsView],
} satisfies AuthContext;

function chain<T extends Record<string, ReturnType<typeof vi.fn>>>(builder: T, methods: (keyof T)[]) {
  methods.forEach((method) => builder[method].mockReturnValue(builder));
  return builder;
}

function makeEventQuery() {
  return chain({ select: vi.fn(), eq: vi.fn(), in: vi.fn(), is: vi.fn(), order: vi.fn(), range: vi.fn() }, ["select", "eq", "in", "is", "order"]);
}

function makeHistoryQuery() {
  return chain({ select: vi.fn(), eq: vi.fn(), is: vi.fn(), neq: vi.fn(), order: vi.fn(), range: vi.fn() }, ["select", "eq", "is", "neq", "order"]);
}

describe("getMemberEvents", () => {
  beforeEach(() => vi.clearAllMocks());

  it("consulta somente inscrições individuais quitadas ou gratuitas no tenant", async () => {
    const memberQuery = chain({ select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn() }, ["select", "eq"]);
    memberQuery.maybeSingle.mockResolvedValue({ data: { id: "member-1" }, error: null });
    const eventQuery = makeEventQuery();
    eventQuery.range.mockResolvedValue({
      data: [{ id: "event-1", name: "Conferência", starts_at: "2026-10-12T22:00:00Z", location_name: "Templo", city: "Goiânia", state: "GO" }],
      count: 1,
      error: null,
    });
    mocks.createClient.mockResolvedValue({
      from: vi.fn((table: string) => table === "members" ? memberQuery : eventQuery),
    });

    const result = await getMemberEvents(context, "member-1");

    expect(eventQuery.eq.mock.calls).toEqual([
      ["church_id", "church-1"],
      ["registrations.church_id", "church-1"],
      ["registrations.member_id", "member-1"],
    ]);
    expect(eventQuery.in).toHaveBeenCalledWith("registrations.payment_status", ["PAID", "NOT_REQUIRED"]);
    expect(eventQuery.is.mock.calls).toEqual([
      ["registrations.event_group_id", null],
      ["registrations.deleted_at", null],
      ["deleted_at", null],
    ]);
    expect(eventQuery.order.mock.calls).toEqual([
      ["starts_at", { ascending: false }],
      ["id", { ascending: false }],
    ]);
    expect(eventQuery.range).toHaveBeenCalledWith(0, 19);
    expect(eventQuery.select).toHaveBeenCalledWith(expect.any(String), { count: "exact" });
    expect(eventQuery.order.mock.invocationCallOrder.at(-1)).toBeLessThan(eventQuery.range.mock.invocationCallOrder[0]);
    expect(result).toEqual({
      items: [{ id: "event-1", name: "Conferência", startsAt: "2026-10-12T22:00:00Z", location: "Templo · Goiânia / GO" }],
      total: 1,
      page: 1,
      pageCount: 1,
    });
  });

  it("nega a consulta sem as permissões do módulo de eventos", async () => {
    await expect(getMemberEvents({ ...context, permissions: [PERMISSIONS.eventsView] }, "member-1"))
      .rejects.toThrow("MEMBER_EVENTS_PERMISSION_DENIED");
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
});

describe("histórico e eventos da ficha", () => {
  it("começa com até 500 itens e reaproveita membro e cargos autorizados na ficha", async () => {
    const roleId = "00000000-0000-4000-8000-000000000001";
    const history = makeHistoryQuery();
    const linkId = "00000000-0000-4000-8000-000000000002";
    history.range.mockResolvedValueOnce({ data: [
      { id: "h", title: "Cargo", history_type: "ROLE_ASSIGNED", new_value: roleId },
      { id: "h2", title: "Cargo", history_type: "ROLE_CHANGED", new_value: roleId, metadata: { member_role_id: linkId } },
    ], count: null, error: null });
    const events = makeEventQuery();
    events.range.mockResolvedValue({ data: [], count: null, error: null });
    const roles = chain({ select: vi.fn(), eq: vi.fn(), in: vi.fn() }, ["select", "eq"]);
    roles.in.mockResolvedValue({ data: [{ id: roleId, name: "Diácono", female_name: "Diaconisa" }], error: null });
    const links = chain({ select: vi.fn(), eq: vi.fn(), in: vi.fn() }, ["select", "eq"]);
    links.in.mockResolvedValue({ data: [{ id: linkId, title_variant: "MALE" }], error: null });
    const tables = { event_registrations: events, member_history: history, roles, member_roles: links };
    const from = vi.fn((table: keyof typeof tables) => tables[table]);
    const readers = createMemberSheetReaders({ from } as never, { ...context, permissions: Object.values(PERMISSIONS) }, "member-1", "FEMALE");
    const page = await readers.history(1);
    expect(page.items.map((item) => item.newValue)).toEqual(["Diaconisa", "Diácono"]);
    expect(page.total).toBe(2);
    expect(history.select.mock.calls[0][1]?.count).toBeUndefined();
    history.range.mockResolvedValueOnce({ data: [{ id: "h3", title: "Cargo", history_type: "ROLE_CHANGED", new_value: roleId, metadata: { member_role_id: linkId } }], count: 1001, error: null });
    await readers.history(2);
    expect(history.select.mock.calls[1][1]).toEqual({ count: "exact" });
    expect(await readers.events(1)).toMatchObject({ total: 0, items: [] });
    expect(events.select.mock.calls[0][1]?.count).toBeUndefined();
    expect(events.select.mock.calls[0][0]).toContain("event:events!event_registrations_event_id_fkey!inner(");
    expect(history.eq).toHaveBeenCalledWith("is_sensitive", false);
    expect(history.range.mock.calls).toEqual([[0, 499], [1000, 1999]]);
    expect(events.range).toHaveBeenCalledWith(0, 499);
    expect(events.eq.mock.calls).toEqual([["church_id", "church-1"], ["member_id", "member-1"], ["event.church_id", "church-1"]]);
    expect(events.is.mock.calls).toEqual([["event_group_id", null], ["deleted_at", null], ["event.deleted_at", null]]);
    expect(events.in).toHaveBeenCalledWith("payment_status", ["PAID", "NOT_REQUIRED"]);
    expect(events.order.mock.calls).toEqual([["event(starts_at)", { ascending: false }], ["event_id", { ascending: false }], ["id", { ascending: false }]]);
    expect(roles.in).toHaveBeenCalledTimes(1);
    expect(links.in).toHaveBeenCalledExactlyOnceWith("id", [linkId]);
    expect(links.eq).toHaveBeenCalledWith("member_id", "member-1");
    expect(from).not.toHaveBeenCalledWith("members");
  });

  it("lista cada evento somente uma vez mesmo com várias inscrições elegíveis", async () => {
    const query = makeEventQuery();
    const event = { id: "a", name: "Encontro", starts_at: "2026-01-02", city: "Goiânia", state: "GO" };
    query.range.mockResolvedValue({ data: [{ event }, { event }, { event: { ...event, id: "b", starts_at: "2026-01-01" } }], error: null });
    const from = vi.fn(() => query);
    const readers = createMemberSheetReaders({ from } as never, { ...context, permissions: Object.values(PERMISSIONS) }, "member-1", null);
    const page = await readers.events(1);
    expect(from).toHaveBeenCalledExactlyOnceWith("event_registrations");
    expect(page).toMatchObject({ total: 2, pageCount: 1, items: [{ id: "a", location: "Goiânia / GO" }, { id: "b" }] });
  });

  it.each([
    { data: [], error: { message: "falha de leitura" } },
    { data: null, error: null },
    { data: [{ event: null }], error: null },
  ])("interrompe a emissão quando a inscrição não pode ser verificada", async (result) => {
    const query = makeEventQuery();
    query.range.mockResolvedValue(result);
    const from = vi.fn(() => query);
    const readers = createMemberSheetReaders({ from } as never, { ...context, permissions: Object.values(PERMISSIONS) }, "member-1", null);
    await expect(readers.events(1)).rejects.toThrow("MEMBER_EVENTS_LOAD_FAILED");
    expect(from).toHaveBeenCalledExactlyOnceWith("event_registrations");
  });

  it("volta a paginar por evento quando o lote de inscrições enche", async () => {
    const query = makeEventQuery();
    const event = { id: "e", name: "Encontro", starts_at: "2026-01-02" };
    query.range.mockResolvedValueOnce({ data: Array.from({ length: 500 }, () => ({ event })), error: null })
      .mockResolvedValueOnce({ data: [event], count: 1, error: null });
    const from = vi.fn(() => query);
    const readers = createMemberSheetReaders({ from } as never, { ...context, permissions: Object.values(PERMISSIONS) }, "member-1", null);
    expect(await readers.events(1)).toMatchObject({ total: 1, pageCount: 1, items: [{ id: "e" }] });
    expect(from.mock.calls.flat()).toEqual(["event_registrations", "events"]);
    expect(query.range.mock.calls).toEqual([[0, 499], [0, 999]]);
    expect(query.select).toHaveBeenLastCalledWith(expect.stringContaining("!inner()"), { count: "exact" });
    expect(query.eq).toHaveBeenCalledWith("registrations.member_id", "member-1");
    expect(query.in).toHaveBeenCalledWith("registrations.payment_status", ["PAID", "NOT_REQUIRED"]);
  });

  it.each([500, 501, 1000, 1001, 10_001])("confere o limite e aproveita a leitura de contagem para completar a página (%i)", async (total) => {
    const query = makeHistoryQuery();
    const data = Array.from({ length: Math.min(total, 1000) }, (_, i) => ({ id: String(i), title: "Teste", history_type: "GENERAL_NOTE" }));
    query.range.mockResolvedValueOnce({ data: data.slice(0, 500), count: null, error: null })
      .mockResolvedValueOnce({ data: data.slice(499), count: total, error: null });
    const readers = createMemberSheetReaders({ from: () => query } as never, { ...context, permissions: Object.values(PERMISSIONS) }, "member-1", null);
    const page = await readers.history(1);
    expect(page.items.map((row) => row.id)).toEqual(data.map((row) => row.id));
    expect(page.total).toBe(total);
    expect(page.pageCount).toBe(Math.ceil(total / 1000));
    expect(query.range.mock.calls).toEqual([[0, 499], [499, 999]]);
    expect(query.select.mock.calls[1][1]).toEqual({ count: "exact" });
  });

  it.each([[null, "499"], [500, "outro"], [499, "499"], [501, "499"]])("recusa total ou limite inconsistente (%s, %s)", async (count, id) => {
    const query = makeHistoryQuery();
    const data = Array.from({ length: 500 }, (_, i) => ({ id: String(i), title: "Teste" }));
    query.range.mockResolvedValueOnce({ data, count: null, error: null }).mockResolvedValueOnce({ data: [{ id }], count, error: null });
    const readers = createMemberSheetReaders({ from: () => query } as never, { ...context, permissions: Object.values(PERMISSIONS) }, "member-1", null);
    await expect(readers.history(1)).rejects.toThrow("MEMBER_HISTORY_LOAD_FAILED");
    expect(query.range).toHaveBeenCalledTimes(2);
  });

  it("filtra sensíveis no banco e usa ordenação determinística antes de paginar", async () => {
    const query = makeHistoryQuery();
    query.range.mockResolvedValue({ data: [], count: 0, error: null });
    mocks.createClient.mockResolvedValue({ from: vi.fn(() => query) });
    await getMemberHistory(context, "member-1", 2, false);
    expect(query.select).toHaveBeenCalledWith(expect.any(String), { count: "exact" });
    expect(query.eq).toHaveBeenCalledWith("is_sensitive", false);
    expect(query.eq).toHaveBeenCalledWith("church_id", "church-1");
    expect(query.order).toHaveBeenCalledWith("id", { ascending: false });
    expect(query.range).toHaveBeenCalledWith(20, 39);
  });
});
