import { beforeEach, expect, it, vi } from "vitest";
import { cancelRegistration, changePaymentStatus, reissueQr, reverseCheckin } from "./event.service";

const mocks = vi.hoisted(() => ({
  context: vi.fn(), admin: vi.fn(), client: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/modules/auth/services/access-context.service", () => ({ requireAccessContext: mocks.context }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.admin }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.client }));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.context.mockResolvedValue({ church: { id: "church" }, permissions: ["finance.view"] });
});

it("rejeita operações de Eventos antes de consultar recursos sem a permissão efetiva", async () => {
  for (const operation of [
    () => cancelRegistration("event", "record", "Motivo"),
    () => changePaymentStatus("event", "record", "CONFIRMED", ""),
    () => reverseCheckin("event", "record", "Motivo"),
    () => reissueQr("event", "record"),
  ]) await expect(operation()).rejects.toThrow("acesso");
  expect(mocks.admin).not.toHaveBeenCalled();
  expect(mocks.client).not.toHaveBeenCalled();
});

it("confere igreja, evento e inscrição antes de reemitir a credencial com a sessão do operador", async () => {
  mocks.context.mockResolvedValue({ church: { id: "church" }, permissions: ["events.checkin"] });
  const lookup = { from: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(), maybeSingle: vi.fn() };
  mocks.admin.mockReturnValue(lookup);
  lookup.maybeSingle.mockResolvedValueOnce({ data: null }).mockResolvedValueOnce({ data: { id: "record" } });
  const rpc = vi.fn().mockResolvedValue({ data: {} });
  mocks.client.mockResolvedValue({ rpc });
  await expect(reissueQr("event", "other")).rejects.toThrow("indisponível");
  expect(rpc).not.toHaveBeenCalled();
  await reissueQr("event", "record");
  expect(lookup.eq.mock.calls).toContainEqual(["church_id", "church"]);
  expect(lookup.eq.mock.calls).toContainEqual(["event_id", "event"]);
  expect(lookup.eq.mock.calls).toContainEqual(["id", "record"]);
  expect(rpc).toHaveBeenCalledWith("reissue_event_registration_qr", { p_registration_id: "record" });
});
