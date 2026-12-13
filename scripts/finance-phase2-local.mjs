// Explicit local targets. No default project, browser storage state or hosted credentials.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

export const json = path => JSON.parse(readFileSync(path, "utf8"));

export function assertLab(env) {
  const config = readFileSync("supabase/config.toml", "utf8");
  const phase3 = /^project_id\s*=\s*"eclesiaf3"/m.test(config);
  assert.ok(env.NEXT_PUBLIC_SUPABASE_URL === (phase3 ? "http://127.0.0.1:56321" : "http://127.0.0.1:56221") &&
    env.E2E_BASE_URL === (phase3 ? "http://127.0.0.1:3268" : "http://127.0.0.1:3267") &&
    env.E2E_FINANCE_FIXTURE === "tmp/finance-e2e-fixture.json" &&
    !existsSync("supabase/.temp/project-ref") &&
    (phase3 || /^project_id\s*=\s*"eclesiaf1b"/m.test(config)),
  "Expected unlinked finance lab B or C");
  return phase3 ? "supabase_db_eclesiaf3" : "supabase_db_eclesiaf1b";
}

export function localSql(input, env = process.env) {
  const container = assertLab(env);
  try {
    return execFileSync("docker", [
      "--context", "colima-eclesia", "exec", "-i", container,
      "psql", "-XqAt", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=sqlstate",
      "-U", "postgres", "-d", "postgres",
    ], { input, encoding: "utf8", stdio: "pipe" }).trim();
  } catch (error) {
    throw new Error("Local SQL failed " + (error.stderr?.match(/ERROR:\s+([0-9A-Z]{5})/)?.[1] ?? ""));
  }
}

// Reauthenticate only the disposable fixture identities. Auth generates the link
// in memory, without sending mail or changing passwords. Keep the original idle
// session separately for an actual timeout check.
async function login(env) {
  const f = json(env.E2E_FINANCE_FIXTURE);
  const m = json(env.E2E_MEMBER_REPORT_FIXTURE);
  const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } });
  const idle = "tmp/phase2-idle.json";
  if (!existsSync(idle)) copyFileSync(env.E2E_STORAGE_STATE, idle);
  const targets = Object.entries(f.sessions).map(([role, id]) => [id, `tmp/finance-${role}-session.json`]);
  for (const { id, name } of m.users) targets.push([id, `tmp/member-reports/${name}.json`]);
  for (const [id, path] of targets) {
    assert.ok(/^tmp\/(finance-\w+-session|member-reports\/\w+)\.json$/.test(path) && existsSync(path));
    const { data } = await admin.auth.admin.getUserById(id);
    const email = data?.user?.email;
    assert.ok(/^(finance|report)-[a-f0-9-]{36}@example\.invalid$/.test(email));
    const result = await admin.auth.admin.generateLink({ type: "magiclink", email });
    assert.ok(!result.error && result.data.user.id === id, "Local Auth link");
    const state = { cookies: [], origins: [] };
    const client = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
      cookies: {
        getAll: () => state.cookies,
        setAll: updates => {
          for (const { name, value } of updates) {
            state.cookies = state.cookies.filter(c => c.name !== name);
            if (value) state.cookies.push({ name, value, domain: "127.0.0.1", path: "/", expires: -1,
              httpOnly: false, secure: false, sameSite: "Lax" });
          }
        },
      },
    });
    const signed = await client.auth.verifyOtp({
      token_hash: result.data.properties.hashed_token, type: "email",
    });
    assert.ok(!signed.error && signed.data.user?.id === id && state.cookies.length > 0, "Local login failed");
    writeFileSync(path, JSON.stringify(state), { mode: 0o600 });
  }
  console.log("Local test sessions refreshed", targets.length);
}

export async function runPhase2(env, command) {
  assertLab(env);
  if (command === "phase2-login") return login(env);
  if (command === "phase2-receipts") {
    const args = ["run", "test:e2e", "--", "e2e/finance-digital-receipt.spec.ts", "--workers=1", "--retries=0"];
    let output;
    try {
      output = execFileSync("npm", args, { env, encoding: "utf8", stdio: "pipe" });
    } catch (error) {
      output = error.stdout;
      process.exitCode = 1;
    }
    const counts = output?.match(/^\s*\d+ (?:passed|skipped|failed|did not run)/gm) ?? [];
    console.log("Local digital receipts", counts.map(line => line.trim()).join(", "));
    if (!counts.some(line => line.trim() === "5 passed")) process.exitCode = 1;
    return;
  }
  const selection = process.argv[3];
  if (selection === "limits") assert.equal(assertLab(env), "supabase_db_eclesiaf3");
  else assert.ok(!selection || ["documents", "access", "receipts", "members"].includes(selection));
  // Keep provider messages and request URLs out of logs, including on failure.
  const args = ["run", "--config", "scripts/finance-phase2.config.mjs"];
  if (selection) args.push("-t", selection);
  let result;
  try {
    result = execFileSync("node_modules/.bin/vitest", args, { env, encoding: "utf8", stdio: "pipe" });
  } catch (error) {
    result = error.stdout;
    process.exitCode = 1;
  }
  let report;
  try { report = JSON.parse(result); } catch { throw new Error("No local Vitest report"); }
  for (const suite of report.testResults) {
    for (const row of suite.assertionResults) {
      if (selection && !row.title.startsWith(selection + " /")) continue;
      const failures = row.failureMessages ?? [];
      const line = failures.join(" ").match(/finance-phase2\.test\.mjs:\d+/)?.[0];
      const step = failures.join(" ").match(/LAB_[A-Z0-9_]+/)?.[0];
      console.log(row.status, row.title, line ?? "", step ?? "");
      if (row.status !== "passed") process.exitCode = 1;
    }
  }
  assert.ok(report.numPassedTests > 0 || process.exitCode === 1, "No local tests executed");
}
