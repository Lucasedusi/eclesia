import { createClient } from "@supabase/supabase-js";
import { beforeEach, expect, it, vi } from "vitest";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { checkinSearchSchema, eventListSchema } from "../validations/event.schemas";
import { getEvent, getEventCheckin, getEventWorkspace, getPublicEvent, listEvents, searchCheckinRegistrations } from "./event.service";

const mocks = vi.hoisted(() => ({
  context: vi.fn(), admin: vi.fn(), client: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/modules/auth/services/access-context.service", () => ({ requireAccessContext: mocks.context }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.admin }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.client }));

const churchId = "church";
const eventId = "event";
const event = { id: eventId, name: "Encontro", church_id: churchId };
const requests = new Map<string, URLSearchParams>();
const rows = new Map<string, unknown>();
const occupancy = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  requests.clear();
  rows.clear();
  rows.set("events", [event]);
  rows.set("rpc/get_event_stats", { open: 4 });
  rows.set("rpc/get_event_occupancy", [{ event_id: eventId, occupied: 1302 }]);
  mocks.context.mockResolvedValue({ church: { id: churchId }, permissions: Object.values(PERMISSIONS) });
  const client = createClient("https://events.test", "test", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const url = new URL(String(input));
        const resource = url.pathname.replace("/rest/v1/", "");
        expect(requests.has(resource)).toBe(false);
        requests.set(resource, url.searchParams);
        if (resource === "rpc/get_event_occupancy") occupancy(JSON.parse(String(init?.body)));
        return Response.json(rows.get(resource) ?? [], { headers: { "Content-Range": resource === "events" ? "0-0/43" : `*/${(rows.get(resource) as unknown[] | undefined)?.length ?? 0}` } });
      },
    },
  });
  mocks.client.mockResolvedValue(client);
  mocks.admin.mockReturnValue(client);
});

function expectScopedReads() {
  for (const [table, query] of requests) {
    if (table.startsWith("rpc/")) continue;
    expect(query.get("church_id"), table).toBe("eq.church");
    expect(query.get("deleted_at"), table).toBe("is.null");
    expect(query.get("select"), table).not.toContain("*");
    if (table.startsWith("event_")) expect(query.get("event_id"), table).toBe("eq.event");
    if (table === "events") expect(query.get("id")).toBe("eq.event");
  }
}

it("carrega apenas a página solicitada e uma ocupação agregada por evento visível", async () => {
  rows.set("events", [event, { ...event, id: "another" }]);
  const result = await listEvents(eventListSchema.parse({ page: 2, type: "MEETING", search: "Encontro" }));
  expect(requests.size).toBe(3);
  const query = requests.get("events")!;
  expect(query.get("select")).not.toMatch(/\*|description|settings|notes|banner/);
  expect(query.get("church_id")).toBe("eq.church");
  expect(query.get("deleted_at")).toBe("is.null");
  expect(query.get("registration_status")).toBe("eq.OPEN");
  expect(query.get("event_type")).toBe("eq.MEETING");
  expect(query.get("or")).toContain("city.ilike.%Encontro%");
  expect(query.get("offset")).toBe("20");
  expect(query.get("limit")).toBe("20");
  expect(occupancy).toHaveBeenCalledWith({ p_church_id: churchId, p_event_ids: [eventId, "another"] });
  expect(result).toMatchObject({ page: 2, total: 43, stats: { open: 4 }, events: [{ occupied: 1302 }, { occupied: 0 }] });
  expect(mocks.admin).not.toHaveBeenCalled();
});

it("não consulta ocupação de eventos na lixeira ou de páginas vazias", async () => {
  const trash = await listEvents(eventListSchema.parse({ status: "DELETED" }));
  expect(requests.get("events")!.get("deleted_at")).toBe("not.is.null");
  expect(trash.events[0].occupied).toBe(0);
  requests.clear();
  rows.set("events", []);
  expect((await listEvents(eventListSchema.parse({}))).events).toEqual([]);
  expect(occupancy).not.toHaveBeenCalled();
});

it("limita o check-in a quatro leituras e filtra confirmações e entradas ativas antes dos limites", async () => {
  rows.set("event_registrations", [{
    id: "registration", participant_name: "Participante", status: "CONFIRMED", congregations: { name: "Sede" },
  }]);
  rows.set("event_checkins", [{
    id: "checkin", event_registration_id: "other", status: "CHECKED_IN", event_registrations: { participant_name: "Visitante" },
  }]);
  const result = await getEventCheckin(eventId);
  expect(mocks.context).toHaveBeenCalledWith(PERMISSIONS.eventCheckin);
  expect(mocks.context).toHaveBeenCalledWith(PERMISSIONS.eventsView);
  expect(mocks.admin).not.toHaveBeenCalled();
  expect(requests.size).toBe(4);
  expectScopedReads();
  expect(requests.get("events")!.get("select")).toBe("id,name");
  const registrations = requests.get("event_registrations")!;
  expect(registrations.get("select")).not.toMatch(/document|email|qr_|payment|amount|metadata/);
  expect(registrations.get("status")).toBe("eq.CONFIRMED");
  expect(registrations.get("event_checkins")).toBe("is.null");
  expect(registrations.get("event_checkins.status")).toBe("eq.CHECKED_IN");
  expect(registrations.get("event_checkins.deleted_at")).toBe("is.null");
  expect(requests.get("event_checkins")!.get("limit")).toBe("10");
  expect(requests.get("event_checkins")!.get("status")).toBe("eq.CHECKED_IN");
  expect(result.event).toEqual({ id: eventId, name: event.name });
  expect(result.registrations[0]).toMatchObject({ participantName: "Participante", congregationName: "Sede" });
  expect(result.checkins[0]).toMatchObject({ participantName: "Visitante", registrationId: "other" });
});

it("preserva o acesso por QR sem consultar participantes sem permissão de listar inscrições", async () => {
  mocks.context.mockResolvedValue({ church: { id: churchId }, permissions: [PERMISSIONS.eventsView, PERMISSIONS.eventCheckin] });
  const result = await getEventCheckin(eventId);
  expect(result.registrations).toEqual([]);
  expect(requests.has("event_registrations")).toBe(false);
  expect(requests.get("event_checkins")!.get("select")).not.toContain("participant_name");
});

it("interrompe todas as consultas de check-in se faltar permissão ou o evento estiver indisponível", async () => {
  mocks.context.mockRejectedValueOnce(new Error("acesso negado"));
  await expect(getEventCheckin(eventId)).rejects.toThrow("acesso negado");
  expect(mocks.client).not.toHaveBeenCalled();
  rows.set("events", []);
  await expect(getEventCheckin(eventId)).rejects.toThrow("indisponível");
  expect([...requests.keys()]).toEqual(["events"]);
});

it("na edição verifica só a existência de inscrição ativa, sem contagem exata", async () => {
  rows.set("event_registrations", [{ id: "registration" }]);
  const result = await getEvent(eventId);
  expect(result.hasRegistrations).toBe(true);
  expectScopedReads();
  expect(requests.get("event_registrations")!.get("limit")).toBe("1");
});

it("carrega itens e respostas somente das inscrições e caravanas exibidas e preserva a ocupação total", async () => {
  rows.set("event_registrations", [{
    id: "registration", status: "CONFIRMED",
    event_registration_items: [{ event_item_id: "item", quantity: 2, event_items: { name: "Camiseta" } }],
    event_registration_field_values: [{ field_key_snapshot: "cor", value: "azul" }],
  }]);
  rows.set("event_groups", [{
    id: "group", status: "CONFIRMED", total_registrations: 12,
    event_registration_items: [{ id: "entry", event_item_id: "item", quantity: 12, item_name: "Camiseta" }],
  }]);
  const result = await getEventWorkspace(eventId);
  expectScopedReads();
  expect(requests.has("event_registration_items")).toBe(false);
  expect(requests.has("event_registration_field_values")).toBe(false);
  const query = requests.get("event_registrations")!;
  expect(query.get("select")).toContain("event_registration_items!event_registration_items_registration_tenant_fkey");
  expect(query.get("select")).toContain("event_registration_field_values!event_registration_field_values_registration_tenant_fkey");
  expect(query.get("select")).not.toMatch(/qr_|idempotency/);
  expect(query.get("event_registration_items.deleted_at")).toBe("is.null");
  expect(query.get("event_registration_field_values.deleted_at")).toBe("is.null");
  expect(requests.get("event_groups")!.get("event_registration_items.deleted_at")).toBe("is.null");
  expect(result.registrations[0]).toMatchObject({
    itemIds: ["item"], itemNames: ["Camiseta"], itemQuantities: { item: 2 }, customFieldValues: { cor: "azul" },
  });
  expect(result.groups[0].items[0]).toMatchObject({ itemId: "item", name: "Camiseta", quantity: 12 });
  expect(result.event.occupied).toBe(1302);
});

it("pagina a busca na portaria antes de devolver apenas os dados de identificação visíveis", async () => {
  rows.set("event_registrations", Array.from({ length: 31 }, (_, i) => ({
    id: String(i), participant_name: "Homônimo", participant_phone: "privado",
  })));
  const page = await searchCheckinRegistrations({ eventId, query: "Homônimo", congregationId: "unit", page: 7 });
  const query = requests.get("event_registrations")!;
  expect(query.get("or")).toContain("participant_name.ilike.");
  expect(query.get("or")).toContain("participant_phone.ilike.");
  expect(query.get("congregation_id")).toBe("eq.unit");
  expect(query.get("status")).toBe("eq.CONFIRMED");
  expect(query.get("event_checkins")).toBe("is.null");
  expect(query.get("order")).toBe("registered_at.desc,id.asc");
  expect(query.get("offset")).toBe("180");
  expect(query.get("limit")).toBe("31");
  expect(page.hasMore).toBe(true);
  expect(page.registrations).toHaveLength(30);
  expect(page.registrations[0]).not.toHaveProperty("participantPhone");
  expectScopedReads();
  expect(mocks.admin).not.toHaveBeenCalled();
});

it("não libera a pesquisa de inscrições para o operador que tem só o leitor", async () => {
  mocks.context.mockResolvedValue({ church: { id: churchId }, permissions: [PERMISSIONS.eventsView, PERMISSIONS.eventCheckin] });
  await expect(searchCheckinRegistrations({ eventId, query: "", congregationId: "", page: 1 })).rejects.toThrow();
  expect(requests.has("event_registrations")).toBe(false);
});

it("valida texto literal e página antes de montar a busca", () => {
  const input = { eventId: "70000000-0000-4000-8000-000000000005", page: 1, query: "D’Ávila" };
  expect(checkinSearchSchema.safeParse(input).success).toBe(true);
  for (const query of ["a,b", "%", "*", "x".repeat(121)]) {
    expect(checkinSearchSchema.safeParse({ ...input, query }).success).toBe(false);
  }
  expect(checkinSearchSchema.safeParse({ ...input, page: 0 }).success).toBe(false);
});

it("soma também a última caravana na ocupação da inscrição pública", async () => {
  const groups = Array.from({ length: 1001 }, (_, i) => ({ id: String(i), total_registrations: i === 1000 ? 7 : 1 }));
  const pages: number[] = [];
  const client = createClient("https://events.test", "test", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input) => {
        const url = new URL(String(input));
        const table = url.pathname.split("/").at(-1);
        if (table === "events") {
          expect(url.searchParams.get("select")).not.toMatch(/\*|notes|settings/);
          return Response.json([event]);
        }
        requests.set(table!, url.searchParams);
        if (table === "event_groups") {
          const from = Number(url.searchParams.get("offset"));
          pages.push(from);
          return Response.json(groups.slice(from, from + 1000), { headers: { "Content-Range": `${from}-${Math.min(from + 999, 1000)}/1001` } });
        }
        if (table === "event_registrations") return new Response(null, { headers: { "Content-Range": "*/201" } });
        return Response.json([]);
      },
    },
  });
  mocks.admin.mockReturnValue(client);
  expect((await getPublicEvent("public", "encontro"))?.event.occupied).toBe(1208);
  expect(pages).toEqual([0, 1000]);
  for (const [table, query] of requests) {
    expect(query.get("church_id"), table).toBe("eq.church");
    if (table.startsWith("event_")) expect(query.get("event_id"), table).toBe("eq.event");
  }
});
