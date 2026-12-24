import { NextRequest, NextResponse } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";
import { proxy } from "./proxy";

const session = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/proxy", () => ({ updateSession: session }));
beforeEach(() => { session.mockReset(); });

it("oculta o diagnóstico fora do desenvolvimento e mantém o design system autenticado", async () => {
  session.mockResolvedValue({ response: NextResponse.next(), authenticated: false, expired: false });
  const result = await proxy(new NextRequest("https://example.test/supabase-test"));
  expect(result.status).toBe(404);
  expect(session).not.toHaveBeenCalled();
  const design = await proxy(new NextRequest("https://example.test/design-system"));
  expect(design.status).toBe(307);
  expect(session).toHaveBeenCalledOnce();
});

it("encaminha apenas o POST exato de notificação ao verificador de assinatura", async () => {
  const path = "/api/payments/webhooks/mercado-pago";
  session.mockReset().mockResolvedValue({ response: NextResponse.next(), authenticated: false, expired: false });
  const call = (url: string, method: string) => proxy(new NextRequest("https://example.test" + url, { method }));
  const result = await call(path, "POST");
  expect(result.status).toBe(200);
  expect(result.headers.get("location")).toBeNull();
  expect(session).not.toHaveBeenCalled();
  expect((await call(path + "/outra", "POST")).status).toBe(303);
  expect((await call(path, "GET")).status).toBe(307);
});

it("não propaga a referência da caravana pelo redirecionamento de login", async () => {
  session.mockResolvedValue({ response: NextResponse.next(), authenticated: false, expired: false });
  const result = await proxy(new NextRequest("https://example.test/verificar/caravana/marcador?x=marcador"));
  expect(result.status).toBe(307);
  expect(result.headers.get("location")).not.toContain("marcador");
  expect(result.headers.get("referrer-policy")).toBe("no-referrer");
  expect(result.headers.get("cache-control")).toContain("no-store");
});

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
  const response = await proxy(new NextRequest("https://example.test/api/telemetry/web-vitals", { method: "POST" }));
  expect(response.status).toBe(200);
  expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  expect(session).not.toHaveBeenCalled();
});

it("libera somente o caminho exato do manifesto do Eklesias", async () => {
  session.mockResolvedValue({ response: NextResponse.next(), authenticated: false, expired: false });
  const url = "https://example.test/eklesias.webmanifest";
  expect((await proxy(new NextRequest(url))).status).toBe(200);
  expect(session).not.toHaveBeenCalled();
  for (const suffix of ["/outra", ".bak"]) {
    expect((await proxy(new NextRequest(url + suffix))).status).toBe(307);
  }
});

it.each(["/", "/financeiro"])("mantém o destino de abertura %s após login", async (path) => {
  for (const expired of [false, true]) {
    session.mockResolvedValue({ response: NextResponse.next(), authenticated: false, expired });
    const response = await proxy(new NextRequest("https://example.test" + path));
    expect(response.status).toBe(307);
    const login = new URL(response.headers.get("location")!);
    expect(login.pathname).toBe("/login");
    expect(login.searchParams.get("next")).toBe(path);
    expect(login.searchParams.get("erro")).toBe(expired ? "sessao-expirada" : null);
  }
});

it("devolve 401 sem redirecionar um POST de impressão sem cookies de sessão", async () => {
  session.mockResolvedValue({ response: NextResponse.next(), authenticated: false, expired: false });
  const request = new NextRequest("https://example.test/api/finance/receipts/print", { method: "POST" });
  const result = await proxy(request);
  expect(result.status).toBe(401);
  expect(result.headers.get("location")).toBeNull();
  expect(result.headers.get("cache-control")).toContain("no-store");
});
