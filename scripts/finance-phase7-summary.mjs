// Offline export, only from the disposable working directory. The account,
// session and fixture objects must never be spread into the exported sample.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { aggregate, projections, estimate, tiers, round } from "./finance-phase7-metrics.mjs";

const load = (name) => JSON.parse(readFileSync("tmp/f7-" + name + ".json", "utf8"));
const { initial, marks, seed } = load("base");
const profile = load("screen");
assert.ok(profile.length > 0 && profile.every((t, i) => t.n === tiers[i]));
const stages = profile.map((t) => {
  const {
    n,
    stop,
    passed,
    reference,
    baseline,
    recovery,
    span,
    elapsed,
    telemetry,
    app,
    reconciliation,
    sql,
    waves,
    byOperation,
    rows,
  } = t;
  const review = existsSync("tmp/f7-recovery-" + n + ".json") ? load("recovery-" + n) : null;
  const operations = rows.map((r) => [r.wave, r.op, r.ms, r.status, r.ok, r.bytes]);
  return {
    n,
    stop,
    passed,
    reference,
    baseline,
    recovery,
    review,
    span,
    elapsed,
    telemetry,
    app,
    reconciliation,
    sql,
    waves,
    byOperation,
    operations,
  };
});
const totalRows = profile.flatMap((t) => t.rows);
const active = profile.reduce((s, t) => s + t.elapsed, 0);
const byOperation = Object.fromEntries(
  Object.entries(Object.groupBy(totalRows, (r) => r.op)).map(([op, rows]) => [op, aggregate(rows, active)]),
);
const finance = Object.fromEntries(
  ["confirmed", "entries", "revisions", "receipts"].map((key) => [
    key,
    profile.reduce((s, t) => s + t.reconciliation[key], 0),
  ]),
);
const hostedPdf = {
  n: 28,
  cpuMs: 417.82142857142856,
  durationMs: 636.2857142857143,
  originBytes: 115194.03571428571,
};
const perThousand = {
  // Each example assumes one invocation per response. Actual invoices count more than the tested routes.
  service: estimate({
    calls: 1000,
    cpuMs: 150000,
    durationMs: 400000,
    originBytes: 50e6,
    clientBytes: 50e6,
    apiBytes: 100e6,
  }),
  document: estimate({
    calls: 1000,
    cpuMs: hostedPdf.cpuMs * 1000,
    durationMs: hostedPdf.durationMs * 1000,
    originBytes: hostedPdf.originBytes * 1000,
    clientBytes: hostedPdf.originBytes * 1000,
    apiBytes: 200e6,
  }),
};
const summary = {
  mode: "short-local",
  seed,
  initial,
  finalFixture: marks.at(-1),
  growth: projections(initial, marks.at(-1)),
  hostedPdf,
  perThousand,
  contrast: existsSync("tmp/f7-contrast.json") ? load("contrast") : null,
  probe: load("smoke"),
  finance,
  byOperation,
  active: round(active),
  attempts: totalRows.length,
  errors: totalRows.filter((r) => !r.ok).length,
  fields: ["wave", "operation", "ms", "http", "ok", "bodyBytes"],
  sqlFields: ["calls", "totalMs", "sharedHits", "sharedReads", "tempBlocksWritten"],
  stages,
};
const output = JSON.stringify(summary, null, 2).replace(
  /\[\s+("[a-zA-Z]+"),\s+("[a-zA-Z]+"),\s+([\d.]+),\s+(\d+),\s+(true|false),\s+(\d+)\s+\]/g,
  "[$1,$2,$3,$4,$5,$6]",
);
assert.ok(
  !/https?:|[a-f0-9]{8}-[a-f0-9]{4}-|@|token|cookie|secret|password|bearer|[A-Za-z0-9_]{60}/i.test(output),
);
writeFileSync("tmp/f7-export.json", output + "\n", { mode: 0o600 });
console.log("Export", summary.attempts, summary.errors, finance);
