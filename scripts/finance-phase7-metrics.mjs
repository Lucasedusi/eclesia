export const tiers = [1, 5, 10, 20, 40, 60, 100];
export const round = (x) => Math.round(x * 100) / 100;
export function acceptable(n, prior) {
  return tiers.indexOf(n) === prior.length && prior.every((x, i) => x.n === tiers[i] && x.passed === true);
}
export function guard({ free, clients, limit, waitMs, deadlocks }) {
  if (![free, clients, limit, waitMs, deadlocks].every(Number.isFinite) || limit <= 0) return "telemetry";
  if (free < 10) return "memory";
  if (clients > limit * 0.8) return "connections";
  if (waitMs > 5000) return "lock";
  if (deadlocks > 0) return "deadlock";
  return null;
}
export function aggregate(rows, durationMs) {
  const n = rows.length,
    sorted = rows.map((x) => x.ms).sort((a, b) => a - b);
  if (!n || !(durationMs > 0) || !sorted.every((x) => Number.isFinite(x) && x >= 0))
    throw new Error("Invalid sample");
  const at = (p) => round(sorted[Math.ceil(p * n) - 1]);
  const errors = rows.filter((x) => !x.ok).length;
  return {
    n,
    errors,
    rate: round(((n - errors) * 1000) / durationMs),
    bytes: rows.reduce((a, b) => a + b.bytes, 0),
    mean: round(sorted.reduce((a, b) => a + b) / n),
    min: at(0.01 / n),
    p50: at(0.5),
    p95: n >= 100 ? at(0.95) : null,
    p99: n >= 1000 ? at(0.99) : null,
    max: at(1),
  };
}
export function schedule(n) {
  if (!tiers.includes(n)) throw new Error("Invalid tier");
  const wave = (name, mix) => ({ name, ops: Array.from({ length: n }, (_, i) => mix[i % mix.length]) });
  const service = [
    "record",
    "list",
    "receipt",
    "search",
    "record",
    "list",
    "expense",
    "list",
    "overview",
    "search",
    "receipt",
    "list",
    "record",
    "search",
    "expense",
    "list",
    "record",
    "list",
    "record",
    "bank",
  ];
  return [
    wave("routine", [
      "page",
      "list",
      "search",
      "record",
      "overview",
      "list",
      "search",
      "list",
      "bank",
      "pdf",
      "list",
      "record",
      "search",
      "page",
      "overview",
      "list",
      "record",
      "search",
      "overview",
      "list",
    ]),
    wave("oneBox", service),
    wave("manyBoxes", service),
    wave("closing", [
      "pdf",
      "transfer",
      "bank",
      "list",
      "ranking",
      "overview",
      "transfer",
      "report",
      "bank",
      "page",
      "list",
      "transfer",
      "report",
      "overview",
      "bank",
      "ranking",
      "transfer",
      "list",
      "report",
      "overview",
    ]),
    wave("oneChurch", ["record"]),
    wave("twoChurches", ["record"]),
  ];
}

// USD before account credits or included allowances. 1 GB = 10^9 bytes.
// US$0.41 is origin transfer in gru1. CDN egress is a separate leg.
export function estimate({ calls, cpuMs, durationMs, originBytes, clientBytes, apiBytes }) {
  const inputs = [calls, cpuMs, durationMs, originBytes, clientBytes, apiBytes];
  if (!inputs.every((x) => Number.isFinite(x) && x >= 0)) throw new Error("Invalid estimate input");
  const raw = {
    cpu: (cpuMs / 3600000) * 0.221,
    memory: ((2 * durationMs) / 3600000) * 0.0183,
    invocations: calls * 0.0000006,
    origin: (originBytes / 1e9) * 0.41,
    cdn: (clientBytes / 1e9) * 0.22,
    api: (apiBytes / 1e9) * 0.09,
  };
  raw.functions = raw.cpu + raw.memory + raw.invocations;
  raw.total = raw.functions + raw.origin + raw.cdn + raw.api;
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Number(v.toFixed(6))]));
}

export function projections(base, latest) {
  const growth = latest.bytes - base.bytes,
    entries = latest.ops - base.ops;
  if (!(growth > 0 && entries > 0)) throw new Error("Missing sample");
  const scenarios = [];
  for (const [name, perMonth, attachments] of [
    ["regular", 3000, 1000],
    ["high", 9000, 3000],
  ]) {
    for (const months of [12, 24, 36]) {
      scenarios.push({
        name,
        months,
        commands: months * perMonth,
        additionalDbGB: round((months * perMonth * growth) / entries / 1e9),
        additionalFilesGB: round((attachments * 500000 * months) / 1e9),
      });
    }
  }
  return { growth, entries, bytesPer1000: Math.round((growth / entries) * 1000), scenarios };
}
