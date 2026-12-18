import { afterEach, expect, it, vi } from "vitest";
import { finishCreation, pendingCreation, rememberCreation } from "./member-creation-intent";

afterEach(() => vi.unstubAllGlobals());

it("isola o recibo pelo vínculo e mantém o pedido mais recente da aba", () => {
  const data = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => data.get(key),
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });
  const first = crypto.randomUUID();
  const next = crypto.randomUUID();
  rememberCreation("current", first);
  expect([...data.values()]).toEqual([first]);
  expect(pendingCreation("other")).toBeNull();
  expect(pendingCreation("current")).toBe(first);
  rememberCreation("current", next);
  finishCreation("current", first);
  expect(pendingCreation("current")).toBe(next);
  finishCreation("current", next);
  expect(data.size).toBe(0);
});

it("permite continuar na aba mesmo sem armazenamento disponível", () => {
  vi.stubGlobal("sessionStorage", undefined);
  const id = crypto.randomUUID();
  rememberCreation("active", id);
  expect(pendingCreation("active")).toBeNull();
  finishCreation("active", id);
});
