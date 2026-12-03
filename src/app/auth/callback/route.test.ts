import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";

const auth = vi.hoisted(() => ({ exchangeCodeForSession: vi.fn(), verifyOtp: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth }) }));
const callback = (query: string) => GET(new NextRequest("http://localhost/auth/callback?" + query));

beforeEach(() => {
  vi.resetAllMocks();
  auth.exchangeCodeForSession.mockResolvedValue({ error: null });
  auth.verifyOtp.mockResolvedValue({ error: null });
});

it("conclui o retorno PKCE da recuperação no mesmo site", async () => {
  const result = await callback("code=local-code&next=/redefinir-senha");
  expect(auth.exchangeCodeForSession).toHaveBeenCalledWith("local-code");
  expect(result.headers.get("location")).toBe("/redefinir-senha");
  expect(result.headers.get("cache-control")).toContain("no-store");
});

it("preserva a recuperação por token e descarta um destino externo", async () => {
  const result = await callback("token_hash=local-hash&type=recovery&next=https://example.invalid");
  expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: "local-hash", type: "recovery" });
  expect(result.headers.get("location")).toBe("/redefinir-senha");
});

it.each(["code=expired", "token_hash=expired&type=recovery", "error=access_denied"])(
  "permite solicitar outro link depois de um retorno inválido (%s)", async query => {
    auth.exchangeCodeForSession.mockResolvedValue({ error: { code: "bad_code_verifier" } });
    auth.verifyOtp.mockResolvedValue({ error: { code: "otp_expired" } });
    const result = await callback(query);
    expect(result.headers.get("location")).toBe("/recuperar-senha?erro=link-invalido");
  },
);

it("preserva caracteres internacionais de um destino interno", async () => {
  const query = new URLSearchParams({ token_hash: "local-hash", type: "email", next: "/membros?busca=João" });
  const result = await callback(query.toString());
  expect(result.headers.get("location")).toBe("/membros?busca=Jo%C3%A3o");
});
