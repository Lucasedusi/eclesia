// Called only in unlinked benchmark archives via finance-local.mjs.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createServerClient } from "@supabase/ssr";

const json = (path) => JSON.parse(readFileSync(path, "utf8"));

export function phase1Target(project) {
  if (project === "eclesiaf1a") return { app: "3266", api: "56121", db: "56122" };
  if (project === "eclesiaf1b") return { app: "3267", api: "56221", db: "56222" };
  if (project === "eclesiaf3") return { app: "3268", api: "56321", db: "56322" };
  if (project === "eclesiaf7") return { app: "3275", api: "56521", db: "56522" };
  return null;
}

function localSql(project, input) {
  try {
    return execFileSync("docker", [
      "--context", "colima-eclesia", "exec", "-i", `supabase_db_${project}`,
      "psql", "-XqAt", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres",
    ], { input, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim();
  } catch (error) {
    // Suppress SQL context, which could contain a row or an identifier.
    const reason = error.stderr?.match(/ERROR:\s+([A-Z_]+|[a-z ]+)/)?.[1];
    throw new Error(`Local finance SQL failed: ${reason ?? "check Docker and fixture"}`);
  }
}

// Per-project counters. Only known RPC names and aggregate measurements leave Postgres.
function rpcCounters(sql) {
  return JSON.parse(sql(`
    with families as (
      select unnest(array['list_finance_units','list_finance_transactions',
        'get_my_access_context','get_finance_entry_catalogs','execute_finance_command',
        'get_finance_overview','get_finance_daily_cash_flow','list_finance_bank_imports',
        'get_finance_report']) as rpc
    ), totals as (
      select rpc, coalesce(sum(calls),0) calls, coalesce(sum(total_exec_time),0) ms
      from families f left join extensions.pg_stat_statements s
        on s.dbid=(select oid from pg_database where datname=current_database())
        and s.userid='authenticated'::regrole and position(f.rpc in s.query)>0
      group by rpc
    )
    select json_build_object('epoch',stats_reset,'dealloc',dealloc,
      'totals',(select json_object_agg(rpc,json_build_array(calls,ms)) from totals))
    from extensions.pg_stat_statements_info;`));
}

function rpcDeltas(start, end) {
  if (start.epoch !== end.epoch || start.dealloc !== end.dealloc) return null;
  const deltas = {};
  for (const [name, [calls, ms]] of Object.entries(start.totals)) {
    const [newCalls, newMs] = end.totals[name];
    if (newCalls < calls || newMs < ms) return null;
    deltas[name] = { calls: newCalls - calls, ms: Math.round(newMs - ms) };
  }
  return deltas;
}

async function checkSessions(env, fixture) {
  const counts = {};
  for (const role of ["admin", "treasurer", "secretary", "observer", "operator", "mixed", "accountant"]) {
    const expected = fixture.sessions[role];
    const path = `tmp/finance-${role}-session.json`;
    const state = json(path);
    const client = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL,
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
        cookies: {
          getAll: () => state.cookies,
          setAll: updates => {
            for (const { name, value } of updates) {
              state.cookies = state.cookies.filter(c => c.name !== name);
              if (value) state.cookies.push({
                name, value, domain: "127.0.0.1", path: "/", expires: -1,
                httpOnly: false, secure: false, sameSite: "Lax",
              });
            }
            writeFileSync(path, JSON.stringify(state), { mode: 0o600 });
          },
        },
      });
    const identity = await client.auth.getUser();
    assert.ok(expected && identity.data.user?.id === expected, `Refresh local session: ${role}`);
    const result = await client.rpc("list_finance_units", { p_church_id: fixture.churchId });
    assert.ok(!result.error && Array.isArray(result.data), `Unit list failed for ${role}`);
    counts[role] = result.data.length;
    if (["treasurer", "observer", "accountant"].includes(role)) {
      assert.ok(result.data.length === 1 && result.data[0].id === fixture.unitId);
      assert.equal(result.data[0].capabilities.create, role === "treasurer");
    }
    if (role === "operator" && counts.admin === 38) {
      const writable = result.data.filter(unit => unit.capabilities.create);
      assert.ok(writable.length === 1 && writable[0].id === fixture.unitId);
    }
  }
  return counts;
}

export async function runPhase1(env, command, project) {
  const target = phase1Target(project);
  assert.ok(target, "Dedicated local project required");
  assert.ok(env.NEXT_PUBLIC_SUPABASE_URL === `http://127.0.0.1:${target.api}`);
  assert.ok(env.E2E_BASE_URL === `http://127.0.0.1:${target.app}`);
  const sql = input => localSql(project, input);
  const fixture = json(env.E2E_FINANCE_FIXTURE);
  const counts = await checkSessions(env, fixture);
  console.log("Verified authenticated units", counts);
  const params = {
    actor: fixture.sessions.admin, church: fixture.churchId, unit: fixture.unitId,
    hq: fixture.headquartersId, member: fixture.memberId, method: fixture.cashMethod,
    cash: fixture.boxes[fixture.unitId].cash,
    expense: fixture.expenseId, offering: fixture.offeringId, department: fixture.departmentId,
  };
  const settings = Object.entries(params).map(([key, value]) => {
    assert.match(value, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/);
    return `set local phase1.${key} = '${value}';`;
  }).join("\n");
  if (command === "populate") {
    assert.equal(counts.admin, 2, "Populate requires a fresh financial fixture");
    const source = readFileSync("scripts/finance-phase1-fixture.sql", "utf8");
    sql(`begin; ${settings}\n${source}\ncommit;`);
    console.log("Fixture populated");
    return;
  }
  assert.equal(counts.admin, 38);
  assert.equal(counts.mixed, 0);
  const snapshot = () => {
    const values = sql(`begin read only; ${settings}
      select (select count(*) from public.members where church_id = current_setting('phase1.church')::uuid and deleted_at is null),
        (select count(*) from public.financial_cashboxes where church_id = current_setting('phase1.church')::uuid and deleted_at is null),
        (select count(*) from public.financial_operations where church_id = current_setting('phase1.church')::uuid and deleted_at is null),
        (select count(*) from public.financial_ledger_entries where church_id = current_setting('phase1.church')::uuid and deleted_at is null),
        (select count(distinct profile_id) from public.user_church_access where church_id = current_setting('phase1.church')::uuid and deleted_at is null and status='ACTIVE');
      commit;`).split("|").map(Number);
    assert.deepEqual(values.slice(0, 2), [3500, 40]);
    assert.equal(values[4], 40);
    return values.slice(0, 4);
  };
  const before = snapshot();
  const cashCents = () => BigInt(sql(`begin read only; ${settings}
    select (current_balance * 100)::bigint from public.financial_cashboxes
      where church_id = current_setting('phase1.church')::uuid
        and congregation_id = current_setting('phase1.unit')::uuid
        and id = current_setting('phase1.cash')::uuid and deleted_at is null;
    commit;`));
  console.log("Fixture members, boxes, commands, ledger rows", before);
  const preflight = readFileSync("supabase/verification/finance_preflight.sql", "utf8");
  function verify() {
    const rows = sql(`begin read only;\n${preflight}\ncommit;`).split("\n");
    assert.ok(rows.length === 12 && rows.every(row => row.endsWith("|0")),
      "Unreconciled local fixture");
  }
  verify();
  if (command === "check") {
    const cases = readFileSync("scripts/finance-phase1-checks.sql", "utf8");
    sql(`begin; ${settings}\ncreate temporary view finance_checks as\n${preflight}\n${cases}\nrollback;`);
    assert.deepEqual(snapshot(), before);
    verify();
    console.log("Verified reference balances, six intentional defects and rollback");
  }
  if (command === "measure") {
    const { measure } = await import("./finance-phase1-browser.mjs");
    const initial = cashCents();
    const counters = rpcCounters(sql);
    const measurements = await measure(env, fixture);
    const rpc = rpcDeltas(counters, rpcCounters(sql));
    const after = snapshot();
    verify();
    const writes = measurements.results.confirmation.length;
    assert.equal(after[2] - before[2], writes);
    assert.equal(after[3] - before[3], writes);
    assert.ok(cashCents() - initial === 1001n * BigInt(writes), "Unexpected cash delta");
    const report = { project, ...measurements, before, after, rpc };
    writeFileSync(`tmp/phase1-${Date.now()}.json`, JSON.stringify(report, null, 2) + "\n", { mode: 0o600 });
    console.log("Verified writes", writes);
  }
}
