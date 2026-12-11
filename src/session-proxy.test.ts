import { NextRequest, NextResponse } from "next/server";
import { expect, it, vi } from "vitest";
import { proxy } from "./proxy";

const session = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/proxy", () => ({ updateSession: session }));

it("mantém a rota de verificação independente e recusa APIs após expiração", async () => {
  const check = await proxy(new NextRequest("https://example.test/api/auth/session"));
  expect(check.status).toBe(200);
  expect(session).not.toHaveBeenCalled();
  session.mockResolvedValue({ response: NextResponse.next(), authenticated: false, expired: true });
  const api = await proxy(new NextRequest("https://example.test/api/members/1"));
  expect(api.status).toBe(401);
  expect(api.headers.get("cache-control")).toContain("no-store");
  expect(api.headers.get("location")).toBeNull();
});

it("não encaminha corpo nem parâmetros de uma ação expirada ao login", async () => {
  session.mockResolvedValue({ response: NextResponse.next(), authenticated: false, expired: true });
  const expired = await proxy(new NextRequest("https://example.test/membros?filtro=privado", { method: "POST" }));
  expect(expired.status).toBe(303);
  expect(expired.headers.get("location")).toBe("https://example.test/login?erro=sessao-expirada&next=%2Fmembros");
  const recovery = await proxy(new NextRequest("https://example.test/recuperar-senha"));
  expect(recovery.status).toBe(200);
});

it("mantém a telemetria pública sem buscar nem renovar sessões", async () => {
  session.mockClear();
  const response = await proxy(new NextRequest("https://example.test/api/telemetry/web-vitals", { method: "POST" }));
  expect(response.status).toBe(200);
  expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  expect(session).not.toHaveBeenCalled();
});
