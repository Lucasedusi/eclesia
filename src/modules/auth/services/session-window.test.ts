import { describe, expect, it, vi } from "vitest";
import { sessionWindow, signActivity } from "./session-window";
import { ABSOLUTE_MS, IDLE_MS, WARNING_MS } from "../utils/session-time";

vi.mock("server-only", () => ({}));
const start = 1_800_000_000_000;
const claims = { sub: "user", session_id: "login", amr: [{ timestamp: start / 1000, method: "password" }] };
const key = "session-test-only";
const at = (ms: number, cookie?: string, identity: Record<string, unknown> = claims) =>
  sessionWindow(identity, cookie, start + ms, key);

describe("prazo da sessão da aplicação", () => {
  it("não altera o vínculo entre abas ao renovar um JWT da mesma sessão", () => {
    const cookie = signActivity(claims, start + 5000, key);
    const original = at(0);
    const active = at(6000, cookie, { ...claims, iat: (start + 6000) / 1000 });
    expect(active?.id).toBe(original?.id);
    expect(active?.id).not.toBe(at(6000, cookie, { ...claims, session_id: "new" })?.id);
  });

  it("avisa com dois minutos e bloqueia no limite exato mesmo depois de renovar o JWT", () => {
    expect([IDLE_MS, ABSOLUTE_MS, WARNING_MS]).toEqual([1_800_000, 28_800_000, 120_000]);
    expect(at(IDLE_MS - 1)?.expiresAt).toBe(start + IDLE_MS);
    expect(at(IDLE_MS, undefined, { ...claims, iat: (start + IDLE_MS) / 1000 })).toBeNull();
  });

  it("reconhece atividade assinada sem prorrogar o limite absoluto", () => {
    const cookie = signActivity(claims, start + IDLE_MS - 1, key);
    expect(at(IDLE_MS, cookie)?.expiresAt).toBe(start + 2 * IDLE_MS - 1);
    const last = signActivity(claims, start + ABSOLUTE_MS - 5000, key);
    expect(at(ABSOLUTE_MS - 1, last)?.expiresAt).toBe(start + ABSOLUTE_MS);
    expect(at(ABSOLUTE_MS, last)).toBeNull();
  });

  it("ignora a hora forjada, o cookie de outro login e a remoção do cookie", () => {
    const cookie = signActivity(claims, start + IDLE_MS - 1000, key);
    for (const changed of [cookie + "x", "invalid", undefined, signActivity(claims, start + IDLE_MS + 100, key)]) {
      expect(at(IDLE_MS, changed)).toBeNull();
    }
    expect(at(IDLE_MS, cookie, { ...claims, session_id: "second" })).toBeNull();
    expect(at(IDLE_MS, cookie, { ...claims, sub: "other" })).toBeNull();
    expect(sessionWindow(claims, cookie, start + IDLE_MS, "another-key")).toBeNull();
  });

  it("usa a primeira autenticação e rejeita sessões sem origem verificável", () => {
    const renewal = { method: "totp", timestamp: (start + IDLE_MS - 1000) / 1000 };
    expect(at(IDLE_MS, undefined, { ...claims, amr: [renewal, ...claims.amr] })).toBeNull();
    for (const identity of [{}, { ...claims, session_id: null }, { ...claims, amr: [] },
      { ...claims, amr: [{ timestamp: "invalid" }] }, { ...claims, amr: [renewal] }]) {
      expect(at(0, undefined, identity)).toBeNull();
    }
    expect(sessionWindow(claims, undefined, start, "")).toBeNull();
    expect(JSON.stringify(at(0))).not.toMatch(/user|login|session-test-only/);
  });
});
