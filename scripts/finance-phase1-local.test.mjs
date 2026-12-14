import { test } from "node:test";
import assert from "node:assert/strict";
import { phase1Target, runPhase1 } from "./finance-phase1-local.mjs";

const local = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:56221",
  E2E_BASE_URL: "http://127.0.0.1:3267",
};

test("the regular local project cannot receive the Phase 1 fixture", async () => {
  assert.equal(phase1Target("eclesia"), null);
  await assert.rejects(runPhase1(local, "populate", "eclesia"), assert.AssertionError);
});

test("a nonlocal URL or a port from another project fails before reading a session", async () => {
  for (const override of [
    { NEXT_PUBLIC_SUPABASE_URL: "https://example.invalid" },
    { E2E_BASE_URL: "https://example.invalid" },
    { NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" },
    { NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:56121" },
    { E2E_BASE_URL: "http://127.0.0.1:3266" },
  ]) {
    await assert.rejects(runPhase1({ ...local, ...override }, "measure", "eclesiaf1b"),
      assert.AssertionError);
  }
  await assert.rejects(runPhase1(local, "check", "eclesiaf1a"), assert.AssertionError);
});

test("the short capacity screen requires its own ports", async () => {
  assert.deepEqual(phase1Target("eclesiaf7"), { app: "3275", api: "56521", db: "56522" });
  await assert.rejects(runPhase1(local, "populate", "eclesiaf7"), assert.AssertionError);
});
