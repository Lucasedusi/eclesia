import { randomBytes } from "node:crypto";
import { beforeEach, expect, it, vi } from "vitest";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { verifyCaravanToken } from "./event-caravan-receipt.service";

const mocks = vi.hoisted(() => ({ access: vi.fn(), admin: vi.fn(), from: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.admin }));
vi.mock("@/lib/supabase/server", () => ({ createClient: () => ({ from: mocks.from }) }));
vi.mock("@/modules/auth/services/access-context.service", () => ({ requireAccessContext: mocks.access }));

function row(data: unknown) {
  const query = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data, error: null }),
  };
  mocks.from.mockReturnValueOnce(query);
  return query;
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.access.mockResolvedValue({ access: { scope: "CHURCH" }, church: { id: "active" } });
});

it("verifica a permissão de caravana, restringe igreja e evento e só usa o hash", async () => {
  const token = randomBytes(16).toString("hex");
  const group = row({ event_id: "event", group_number: "group", responsible_phone: "private" });
  const event = row({ name: "Teste" });
  const receipt = await verifyCaravanToken(token);
  expect(mocks.access).toHaveBeenCalledWith(PERMISSIONS.eventGroupsView);
  expect(mocks.admin).not.toHaveBeenCalled();
  for (const query of [group, event]) {
    expect(query.eq).toHaveBeenCalledWith("church_id", "active");
    expect(query.is).toHaveBeenCalledWith("deleted_at", null);
  }
  expect(group.eq).toHaveBeenCalledWith("status", "CONFIRMED");
  expect(group.eq).toHaveBeenCalledWith("verification_token_hash", expect.stringMatching(/^[0-9a-f]{64}$/));
  expect(event.eq).toHaveBeenCalledWith("id", "event");
  expect(receipt).toMatchObject({ eventName: "Teste", groupNumber: "group" });
  expect(JSON.stringify(receipt)).not.toContain("private");
});

it("não consulta o acervo fora do escopo ou com código inválido", async () => {
  mocks.access.mockResolvedValueOnce({ access: { scope: "CONGREGATION" } });
  expect(await verifyCaravanToken(randomBytes(16).toString("hex"))).toBeNull();
  expect(await verifyCaravanToken("invalid")).toBeNull();
  expect(mocks.from).not.toHaveBeenCalled();
  expect(mocks.admin).not.toHaveBeenCalled();
});

it("não divulga um grupo cujo evento não esteja disponível pela RLS", async () => {
  row({ event_id: "unavailable" });
  row(null);
  expect(await verifyCaravanToken(randomBytes(16).toString("hex"))).toBeNull();
  expect(mocks.admin).not.toHaveBeenCalled();
});
