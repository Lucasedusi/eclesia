import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregate, guard, acceptable, schedule, estimate, projections } from "./finance-phase7-metrics.mjs";
test("each tier needs a passing predecessor, including the optional peaks", () => {
  assert.equal(acceptable(1, []), true);
  assert.equal(acceptable(2, []), false);
  assert.equal(acceptable(5, [{ n: 1, passed: false }]), false);
  assert.equal(acceptable(60, [{ n: 40, passed: true }]), false);
  assert.equal(
    acceptable(
      100,
      [1, 5, 10, 20, 40, 60].map((n) => ({ n, passed: true })),
    ),
    true,
  );
});
test("includes failures in latency, throughput counts confirmed operations only", () => {
  const a = aggregate(
    [
      { ms: 1, ok: true, bytes: 11 },
      { ms: 50, ok: false, bytes: 0 },
    ],
    2000,
  );
  assert.deepEqual([a.n, a.errors, a.rate, a.p95, a.p99, a.max], [2, 1, 0.5, null, null, 50]);
  const more = (n) =>
    aggregate(
      Array.from({ length: n }, (_, i) => ({ ok: true, ms: i + 1, bytes: 0 })),
      5000,
    );
  assert.equal(more(100).p95, 95);
  assert.equal(more(999).p99, null);
  assert.equal(more(1000).p99, 990);
});
test("stops immediately on missing telemetry, low memory, locks, deadlocks or saturation", () => {
  const good = { free: 30, clients: 10, limit: 60, waitMs: 3, deadlocks: 0 };
  assert.equal(guard(good), null);
  for (const v of [
    { free: 9 },
    { clients: 49 },
    { waitMs: 5001 },
    { deadlocks: 1 },
    { limit: 0 },
    { free: NaN },
  ])
    assert.ok(guard({ ...good, ...v }));
});
test("same operations in both service waves, bounded mix across sizes", () => {
  for (const size of [1, 5, 10, 20, 40, 60, 100]) {
    const waves = schedule(size);
    assert.equal(waves.length, 6);
    assert.ok(waves.every((w) => w.ops.length === size));
    assert.deepEqual(waves[1].ops, waves[2].ops);
  }
});
test("separates GB, GB-hours, invocation rates and the sampled growth", () => {
  const cost = estimate({
    calls: 1000,
    cpuMs: 3600000,
    durationMs: 3600000,
    originBytes: 1e9,
    clientBytes: 1e9,
    apiBytes: 1e9,
  });
  assert.deepEqual(
    [cost.cpu, cost.memory, cost.invocations, cost.origin, cost.cdn, cost.api],
    [0.221, 0.0366, 0.0006, 0.41, 0.22, 0.09],
  );
  const growth = projections({ bytes: 100, ops: 5 }, { bytes: 1100, ops: 15 });
  assert.equal(growth.bytesPer1000, 100000);
  assert.equal(growth.scenarios.at(-1).additionalFilesGB, 54);
  assert.throws(() => estimate({ calls: -1 }));
});
