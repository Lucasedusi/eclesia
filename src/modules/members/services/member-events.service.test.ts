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

describe("getMemberEvents", () => {
  beforeEach(() => vi.clearAllMocks());

  it("consulta somente inscrições individuais quitadas ou gratuitas no tenant", async () => {
    const memberQuery = chain({ select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn() }, ["select", "eq"]);
    memberQuery.maybeSingle.mockResolvedValue({ data: { id: "member-1" }, error: null });
    const eventQuery = chain({ select: vi.fn(), eq: vi.fn(), in: vi.fn(), is: vi.fn(), order: vi.fn(), range: vi.fn() }, ["select", "eq", "in", "is", "order"]);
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

describe("getMemberHistory para impressão", () => {
  it("usa lotes de 500 e reaproveita membro e cargos autorizados na ficha", async () => {
    const roleId = "00000000-0000-4000-8000-000000000001";
    const history = chain({ select: vi.fn(), eq: vi.fn(), is: vi.fn(), neq: vi.fn(), order: vi.fn(), range: vi.fn() }, ["select", "eq", "is", "neq", "order"]);
    const linkId = "00000000-0000-4000-8000-000000000002";
    history.range.mockResolvedValue({ data: [
      { id: "h", title: "Cargo", history_type: "ROLE_ASSIGNED", new_value: roleId },
      { id: "h2", title: "Cargo", history_type: "ROLE_CHANGED", new_value: roleId, metadata: { member_role_id: linkId } },
    ], count: 501, error: null });
    const events = chain({ select: vi.fn(), eq: vi.fn(), is: vi.fn(), in: vi.fn(), order: vi.fn(), range: vi.fn() }, ["select", "eq", "is", "in", "order"]);
    events.range.mockResolvedValue({ data: [], count: 0, error: null });
    const roles = chain({ select: vi.fn(), eq: vi.fn(), in: vi.fn() }, ["select", "eq"]);
    roles.in.mockResolvedValue({ data: [{ id: roleId, name: "Diácono", female_name: "Diaconisa" }], error: null });
    const links = chain({ select: vi.fn(), eq: vi.fn(), in: vi.fn() }, ["select", "eq"]);
    links.in.mockResolvedValue({ data: [{ id: linkId, title_variant: "MALE" }], error: null });
    const tables = { events, member_history: history, roles, member_roles: links };
    const from = vi.fn((table: keyof typeof tables) => tables[table]);
    const readers = createMemberSheetReaders({ from } as never, { ...context, permissions: Object.values(PERMISSIONS) }, "member-1", "FEMALE");
    expect((await readers.history(1)).items.map((item) => item.newValue)).toEqual(["Diaconisa", "Diácono"]);
    await readers.history(2);
    await readers.events(1);
    expect(history.eq).toHaveBeenCalledWith("is_sensitive", false);
    expect(history.range.mock.calls).toEqual([[0, 499], [500, 999]]);
    expect(events.range).toHaveBeenCalledWith(0, 499);
    expect(events.eq).toHaveBeenCalledWith("registrations.member_id", "member-1");
    expect(events.in).toHaveBeenCalledWith("registrations.payment_status", ["PAID", "NOT_REQUIRED"]);
    expect(roles.in).toHaveBeenCalledTimes(1);
    expect(links.in).toHaveBeenCalledExactlyOnceWith("id", [linkId]);
    expect(links.eq).toHaveBeenCalledWith("member_id", "member-1");
    expect(from).not.toHaveBeenCalledWith("members");
  });

  it("filtra sensíveis no banco e usa ordenação determinística antes de paginar", async () => {
    const query = chain({ select: vi.fn(), eq: vi.fn(), is: vi.fn(), neq: vi.fn(), order: vi.fn(), range: vi.fn() }, ["select", "eq", "is", "neq", "order"]);
    query.range.mockResolvedValue({ data: [], count: 0, error: null });
    mocks.createClient.mockResolvedValue({ from: vi.fn(() => query) });
    await getMemberHistory(context, "member-1", 2, false);
    expect(query.eq).toHaveBeenCalledWith("is_sensitive", false);
    expect(query.eq).toHaveBeenCalledWith("church_id", "church-1");
    expect(query.order).toHaveBeenCalledWith("id", { ascending: false });
    expect(query.range).toHaveBeenCalledWith(20, 39);
  });
});
