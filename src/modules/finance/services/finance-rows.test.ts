import { describe, expect, it, vi } from "vitest";
import { readFinanceRows } from "./finance-rows";
vi.mock("server-only", () => ({}));

describe("complete finance catalog and history reads", () => {
  it.each([0, 99, 100, 101, 1000, 1001, 2103])("reads %i records despite a smaller API limit", async count => {
    const rows = Array.from({ length: count }, (_, id) => ({ id, name: "Empate" }));
    const load = vi.fn(async (from: number, to: number) => ({
      data: rows.slice(from, Math.min(from + 100, to + 1)), count, error: null,
    }));
    expect(await readFinanceRows(load, row => row.id)).toEqual(rows);
    expect(load).toHaveBeenCalledTimes(Math.max(1, Math.ceil(count / 100)));
  });
  it.each(["duplicate", "count", "empty", "missing", "failed"])("rejects %s instead of a partial set", async issue => {
    await expect(readFinanceRows(async from => ({
      data: from && issue === "empty" ? [] : [{ id: issue === "duplicate" ? 0 : from }],
      count: issue === "missing" ? null : from && issue === "count" ? 3 : 2,
      error: from && issue === "failed" ? { message: "internal" } : null,
    }), row => row.id)).rejects.toThrow("UNAVAILABLE");
  });
});
