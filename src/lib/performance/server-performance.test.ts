import { afterEach, expect, it, vi } from "vitest";
import { measureServerOperation } from "./server-performance";

vi.mock("server-only", () => ({}));
afterEach(() => vi.restoreAllMocks());

it("identifica a primeira operação concorrente e mede a idade do processo somente quando solicitada", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  let finish!: () => void;
  const first = measureServerOperation("test.access", () => new Promise<void>(resolve => { finish = resolve; }),
    { route: "/", observeRuntime: true, supabaseCalls: null });
  await measureServerOperation("test.access", async () => "done", { route: "/" });
  finish();
  await first;
  expect(log.mock.calls[0][1]).toMatchObject({ cacheState: "warm" });
  expect(log.mock.calls[0][1]).not.toHaveProperty("processAgeAtEndMs");
  expect(log.mock.calls[1][1]).toMatchObject({ route: "/", cacheState: "cold", processAgeAtEndMs: expect.any(Number) });
  expect(log.mock.calls[1][1]).not.toHaveProperty("supabaseCalls");
});
