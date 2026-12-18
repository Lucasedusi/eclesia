import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET, POST } from "./route";
import { ACTIVITY_COOKIE } from "@/modules/auth/services/session-window";
import { IDLE_MS } from "@/modules/auth/utils/session-time";

const access = vi.hoisted(() => vi.fn());
vi.mock("@/modules/auth/services/access-context.service", () => ({ checkAccessVersion: access }));
const auth = vi.hoisted(() => ({ getClaims: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth }) }));
const origin = "https://example.test";
const now = 1_800_000_000_000;
const request = (id?: string, from = origin) => new NextRequest(origin + "/api/auth/session", {
  method: id ? "POST" : "GET",
  headers: { origin: from, host: "example.test", "x-session-id": id ?? "" },
});
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  vi.stubEnv("SUPABASE_SECRET_KEY", "only-for-tests");
  auth.getClaims.mockReset().mockResolvedValue({ data: { claims: {
    sub: "user", session_id: "login", amr: [{ method: "password", timestamp: (now - 60_000) / 1000 }],
  } } });
});
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

it("consultas não prolongam o prazo e atividade autenticada usa a hora do servidor", async () => {
  const response = await GET(request());
  const session = await response.json();
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.cookies.get(ACTIVITY_COOKIE)).toBeUndefined();
  expect(session.expiresAt).toBe(now + IDLE_MS - 60_000);
  const renewed = await POST(request(session.id));
  expect(renewed.cookies.get(ACTIVITY_COOKIE)).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
  expect((await renewed.json()).expiresAt).toBe(now + IDLE_MS);
});

it("não aceita outra origem, aba com outro login ou atividade após o limite", async () => {
  const { id } = await (await GET(request())).json();
  const missing = request(id);
  missing.headers.delete("origin");
  expect((await POST(missing)).status).toBe(403);
  const crossSite = request(id);
  crossSite.headers.set("sec-fetch-site", "cross-site");
  expect((await POST(crossSite)).status).toBe(403);
  expect((await POST(request(id, "https://other.test"))).status).toBe(403);
  expect((await POST(request("stale"))).status).toBe(409);
  vi.advanceTimersByTime(IDLE_MS);
  const expired = await POST(request(id));
  expect(expired.status).toBe(401);
  expect(expired.cookies.get(ACTIVITY_COOKIE)).toBeUndefined();
});

it("diferencia ausência de sessão de indisponibilidade temporária", async () => {
  auth.getClaims.mockResolvedValueOnce({ data: null, error: null });
  expect((await GET(request())).status).toBe(401);
  auth.getClaims.mockResolvedValueOnce({ data: null, error: { status: 503 } });
  expect((await GET(request())).status).toBe(503);
});

it("confere o vínculo na retomada sem renovar a sessão ou expor permissões", async () => {
  const resume = request();
  resume.headers.set("x-access-version", "a".repeat(64));
  const memberId = crypto.randomUUID();
  resume.headers.set("x-active-member", memberId);
  access.mockResolvedValueOnce(true).mockResolvedValueOnce(false).mockResolvedValueOnce(null);
  expect((await GET(resume)).status).toBe(200);
  const stale = await GET(resume);
  expect(stale.status).toBe(409);
  expect(await stale.json()).toBeNull();
  expect(stale.cookies.get(ACTIVITY_COOKIE)).toBeUndefined();
  expect((await GET(resume)).status).toBe(503);
  expect(access).toHaveBeenCalledWith(expect.anything(), "a".repeat(64), memberId);
  expect(access).toHaveBeenCalledTimes(3);
});
