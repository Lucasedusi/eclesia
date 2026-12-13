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

it("records bytes without row metadata and separates an unknown call count from zero", async () => {
  const log = vi.spyOn(console, "info").mockImplementation(() => {});
  await measureServerOperation("test.bytes", async () => new Uint8Array(123));
  await measureServerOperation("test.zero", async () => 1, { supabaseCalls: 0 });
  expect(log.mock.calls[0][1]).toMatchObject({ outputBytes: 123 });
  expect(log.mock.calls[0][1]).not.toHaveProperty("supabaseCalls");
  expect(log.mock.calls[0][1]).not.toHaveProperty("rows");
  expect(log.mock.calls[1][1]).toMatchObject({ supabaseCalls: 0 });
});
