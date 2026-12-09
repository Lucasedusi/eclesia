import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { requestPasswordRecovery } from "./password-recovery.service";

const { reset, schedule, ip } = vi.hoisted(() => ({
  reset: vi.fn(), schedule: vi.fn(), ip: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: schedule }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-vercel-forwarded-for": ip(), host: "evil.invalid" }) }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: { resetPasswordForEmail: reset } }) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { resetPasswordForEmail: reset } }) }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("VERCEL_TARGET_ENV", "staging");
  vi.stubEnv("SEND_EMAIL_HOOK_SECRET", "test");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://eklesias.vercel.app");
  ip.mockReturnValue("192.0.2.1");
  reset.mockResolvedValue({ error: null });
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); vi.useRealTimers(); });

it("usa o domínio da staging e agenda o pedido sem esperar pela resposta da conta", async () => {
  await requestPasswordRecovery("local@example.invalid");
  expect(reset).not.toHaveBeenCalled();
  await schedule.mock.calls[0][0]();
  expect(reset).toHaveBeenCalledWith("local@example.invalid", { redirectTo: "https://staging.eklesias.com.br/auth/callback" });
});

it("limita solicitações por IP e libera nova tentativa após o intervalo", async () => {
  vi.useFakeTimers();
  ip.mockReturnValue("192.0.2.2");
  for (let i = 0; i < 9; i++) await requestPasswordRecovery("local@example.invalid");
  expect(schedule).toHaveBeenCalledTimes(8);
  vi.advanceTimersByTime(300001);
  await requestPasswordRecovery("local@example.invalid");
  expect(schedule).toHaveBeenCalledTimes(9);
});

it("registra erros de transporte e de limite sem gravar destinatário ou detalhes do provedor", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  reset.mockRejectedValueOnce(new Error("privado")).mockResolvedValueOnce({ error: { status: 429, message: "privado" } });
  for (let i = 0; i < 2; i++) {
    await requestPasswordRecovery("privado@example.invalid");
    await schedule.mock.calls[i][0]();
  }
  expect(log).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(log.mock.calls)).not.toContain("privado");
});
