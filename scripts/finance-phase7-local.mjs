// Run via finance-local.mjs in a new archive. No remote targets or credentials accepted.
import assert from "node:assert/strict";
import { aggregate, round, schedule, acceptable, guard } from "./finance-phase7-metrics.mjs";
import { createInterface } from "node:readline";
import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { statSync, existsSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { z } from "zod";

const db = "supabase_db_eclesiaf7",
  base = "http://127.0.0.1:3275",
  url = "http://127.0.0.1:56521";
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const write = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2) + "\n", { mode: 0o600 });
const docker = ["--context", "colima-eclesia", "exec", "-i", db];
const psql = [...docker, "psql", "-XqAt", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres"];
function sql(input) {
  try {
    return execFileSync("docker", psql, { input, encoding: "utf8", stdio: "pipe", timeout: 45000 }).trim();
  } catch (e) {
    const code = e.stderr?.match(/ERROR:\s+([A-Z_]{3,50}|[a-z ]{3,40})/)?.[1];
    throw new Error("Isolated SQL " + (code ?? "failed"));
  }
}
const id = (v) => "'" + z.uuid().parse(v) + "'";
const stats = () =>
  JSON.parse(
    sql(`select json_build_object('ops',count(*),'db',pg_database_size(current_database()),
  'bytes',(select sum(pg_total_relation_size(relid)) from pg_stat_user_tables where relname like 'financial_%' or relname='audit_logs'),
  'audit',(select count(*) from public.audit_logs)) from public.financial_operations`),
  );
function check() {
  const rows = sql(
    "begin read only;\n" + readFileSync("supabase/verification/finance_preflight.sql", "utf8") + "\ncommit;",
  ).split("\n");
  assert.ok(rows.length === 12 && rows.every((r) => r.endsWith("|0")), "Reconciliation failed");
}
const path = "tmp/f7-base.json";
function prepare(f) {
  assert.ok(!existsSync(path));
  const b = sql("select id from public.churches where name='Finance Field B'");
  const actor = randomUUID();
  const source = readFileSync("scripts/finance-phase7-history.sql", "utf8");
  const other = JSON.parse(
    sql(`begin; set local f7.a=${id(f.churchId)};set local f7.b=${id(b)};
 set local f7.actor=${id(f.sessions.admin)};set local f7.actor_b=${id(actor)};
 set local f7.method=${id(f.cashMethod)};
 ${source}
 commit;`),
  );
  const boxes = (church) =>
    JSON.parse(
      sql(`select json_agg(json_build_object('unit',c.id,'cash',x.id,'target',t.id)
   order by c.is_headquarters desc,c.name) from public.congregations c
   join public.financial_cashboxes x on c.church_id=x.church_id and x.congregation_id=c.id and x.name='Histórico 7'
   left join public.financial_cashboxes t on c.church_id=t.church_id and t.congregation_id=c.id and t.id<>x.id and t.cashbox_type='CASH'
   where c.church_id=${id(church)}`),
    );
  const A = {
    boxes: boxes(f.churchId),
    church: f.churchId,
    actor: f.sessions.admin,
    cashMethod: f.cashMethod,
    offeringId: f.offeringId,
    expenseId: f.expenseId,
    departmentId: f.departmentId,
  };
  const B = { boxes: boxes(b), church: b, actor, ...other };
  assert.ok(A.boxes.length === 38 && B.boxes.length === 1);
  check();
  write(path, { A, B, initial: stats(), seed: 701, marks: [] });
  console.log("F7 prepared", A.boxes.length, B.boxes.length);
}
async function history() {
  const fixture = read(path),
    { A, seed, marks } = fixture;
  const boxes = A.boxes.map((s) => id(s.cash)).join(","),
    units = A.boxes.map((s) => id(s.unit)).join(",");
  let current = stats().ops;
  assert.equal(current, marks.at(-1)?.ops ?? fixture.initial.ops);
  while (current < 12000) {
    const end = Math.min(current + 250, 12000);
    sql(`begin;set local statement_timeout='30s';set local role authenticated;
     set local "request.jwt.claim.sub"=${id(A.actor)};
     do $$
     declare
       units uuid[]:=array[${units}]::uuid[]; boxes uuid[]:=array[${boxes}]::uuid[];
       n int; incoming boolean;
     begin
       for i in ${current + 1}..${end} loop
         n:=1+(i*17+${seed})%38;
         incoming:=i%5<>0;
         perform public.execute_finance_command(${id(A.church)},jsonb_build_object(
           'kind','RECORD','operationKey',gen_random_uuid(),'mode','SINGLE','congregationId',units[n],
           'direction',case when incoming then 'INCOME' else 'EXPENSE' end,
           'date',date '2024-01-01'+((i*157+${seed})%1065),'cashboxId',boxes[n],'paymentMethodId',${id(A.cashMethod)},
           'contributor',jsonb_build_object('kind','UNREGISTERED','name','Teste local '||i),
           'issueReceipt',incoming and i%17=0,
           'items',jsonb_build_array(jsonb_build_object('categoryId',case when incoming then ${id(A.offeringId)} else ${id(A.expenseId)} end,
           'departmentId',${id(A.departmentId)},'amountCents',100+i%1901))));
       end loop;
     end $$;commit;`);
    const now = stats();
    assert.equal(now.ops, end);
    marks.push(now);
    write(path, fixture);
    current = end;
    if (marks.length % 10 === 0) console.log("F7 history", current);
    assert.ok(resources().free >= 15, "VM memory");
    await wait(100);
  }
  check();
  console.log("F7 history checked", current);
}
function resources() {
  const values = execFileSync(
    "docker",
    [...docker, "sh", "-c", "head -1 /proc/stat; head -4 /proc/meminfo"],
    { encoding: "utf8" },
  )
    .trim()
    .split("\n");
  const cpu = values[0].trim().split(/\s+/).slice(1, 9).map(Number);
  const kb = (i) => Number(values[i].split(/\s+/)[1]);
  return {
    total: cpu.reduce((a, b) => a + b),
    idle: cpu[3] + cpu[4],
    free: (100 * kb(3)) / kb(1),
    availableMiB: kb(3) / 1024,
  };
}

export async function runPhase7(env, mode) {
  assert.ok(
    env.NEXT_PUBLIC_SUPABASE_URL === url &&
      env.E2E_BASE_URL === base &&
      env.E2E_FINANCE_FIXTURE === "tmp/finance-e2e-fixture.json" &&
      /^project_id\s*=\s*"eclesiaf7"$/m.test(readFileSync("supabase/config.toml", "utf8")) &&
      !existsSync("supabase/.temp/project-ref") &&
      !readdirSync(".").some((n) => n.startsWith(".env") && n !== ".env.example"),
  );
  assert.match(
    execFileSync(
      "docker",
      ["context", "inspect", "colima-eclesia", "--format", "{{.Endpoints.docker.Host}}"],
      { encoding: "utf8" },
    ).trim(),
    /^unix:\/\/.*\/eclesia\/docker.sock$/,
  );
  assert.equal(
    sql("select count(*)||'|'||max(version) from supabase_migrations.schema_migrations"),
    "155|20261213201931",
  );
  assert.equal(
    sql("select count(*) from auth.users where email is null or email not like '%@example.invalid'"),
    "0",
  );
  assert.ok(resources().free >= 15, "VM memory");
  if (mode === "prepare") return prepare(read(env.E2E_FINANCE_FIXTURE));
  if (mode === "history") return history();
  const fixture = read(path);
  if (mode === "login") return login(env);
  if (mode === "users") return users(env, fixture);
  const { created, list } = read(sessions);
  assert.ok(Date.now() - created < 25 * 60000 && list.length === 110, "Renew local sessions");
  if (mode === "smoke") return smoke(env, fixture, list);
  if (mode === "contrast") return contrast(env, fixture, list);
  if (mode === "recovery") return recoveryCheck(env, fixture, list);
  if (/^tier-(1|5|10|20|40|60|100)$/.test(mode)) return tier(env, fixture, list, Number(mode.slice(5)));
  throw new Error("Unknown Phase 7 action");
}

const accounts = "tmp/f7-accounts.json",
  sessions = "tmp/f7-sessions.json";
async function users(env, { A, B }) {
  assert.ok(!existsSync(accounts));
  const admin = createClient(url, env.SUPABASE_SECRET_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const auth = [];
  for (let n = 0; n < 110; n++) {
    const credentials = {
      email: "screen-" + randomUUID() + "@example.invalid",
      password: randomUUID() + "Xx1!",
    };
    const created = await admin.auth.admin.createUser({
      ...credentials,
      email_confirm: true,
      user_metadata: { full_name: "Teste de capacidade" },
    });
    assert.ok(!created.error && created.data.user.id, "Local account");
    auth.push({ ...credentials, actor: created.data.user.id, church: n < 100 ? A.church : B.church });
    if (n % 10 === 9) {
      assert.ok(resources().free >= 15);
      await wait(100);
    }
  }
  sql(`begin;
   insert into public.profiles(id,full_name,status) values ${auth.map((a) => "(" + id(a.actor) + ",'Teste local','ACTIVE')").join(",")}
     on conflict(id) do update set status='ACTIVE';
   insert into public.user_church_access(profile_id,church_id,role,access_scope,status,accepted_at)
     values ${auth.map((a) => "(" + id(a.actor) + "," + id(a.church) + ",'ADMIN','CHURCH','ACTIVE',now())").join(",")};
   commit;`);
  write(accounts, auth);
  console.log("F7 accounts", auth.length);
  await login(env);
}
async function login(env) {
  const list = [];
  for (const { email, password, actor, church } of read(accounts)) {
    assert.ok(/^screen-[\da-f-]{36}@example\.invalid$/.test(email));
    let cookies = [];
    const client = createServerClient(url, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
      cookies: {
        getAll: () => cookies,
        setAll: (updates) => {
          cookies = updates.filter((c) => c.value);
        },
      },
    });
    const signed = await client.auth.signInWithPassword({ email, password });
    assert.ok(
      !signed.error && signed.data.user?.id === actor && cookies.length,
      "Local login " + list.length,
    );
    const { data, error } = await client.rpc("list_finance_units", { p_church_id: church });
    assert.ok(!error && data?.length === (list.length < 100 ? 38 : 1), "Access check " + list.length);
    list.push({
      actor,
      church,
      access: signed.data.session.access_token,
      cookie: cookies.map((c) => c.name + "=" + encodeURIComponent(c.value)).join("; "),
    });
    if (list.length % 10 === 0) {
      assert.ok(resources().free >= 15);
      await wait(100);
    }
  }
  assert.equal(new Set(list.map((x) => x.actor)).size, 110);
  write(sessions, { created: Date.now(), list });
  console.log("F7 verified sessions", list.length);
}

const month = "2026-11",
  day = "2026-11-22";
function request(env, fixture, list, wave, op, i) {
  const other = wave === "twoChurches" && i % 2 === 1 && i < 21;
  const a = other ? fixture.B : fixture.A;
  const actor = list[other ? 100 + (i - 1) / 2 : i];
  const box = a.boxes[wave === "oneBox" ? 0 : i % a.boxes.length];
  assert.equal(actor.church, a.church);
  const unit = box.unit;
  const fn = (name, args, validate, expected) => ({
    uri: url + "/rest/v1/rpc/" + name,
    headers: { apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, authorization: "Bearer " + actor.access },
    data: { p_church_id: a.church, ...args },
    validate: (b) => validate(JSON.parse(b)),
    expected,
  });
  const args = { p_unit: unit };
  if (op === "list")
    return fn(
      "list_finance_transactions",
      { ...args, p_filters: { month, page: 1, search: "", direction: "ALL", status: "ALL" } },
      (r) => r.page === 1 && r.items.length > 0 && r.items.length <= 20,
    );
  if (op === "search")
    return fn(
      "lookup_finance_contributors",
      { ...args, p_kind: "NAME", p_value: "Cadastro simulado" },
      (r) => Array.isArray(r) && r.length > 0,
    );
  if (op === "bank")
    return fn(
      "list_finance_bank_imports",
      { ...args, p_page: 1 },
      (r) => Array.isArray(r.batches) && r.page === 1,
    );
  if (op === "overview")
    return fn(
      "get_finance_overview",
      { ...args, p_month: month },
      (r) => r && typeof r === "object" && Object.keys(r).length > 0,
    );
  if (op === "ranking")
    return fn(
      "get_finance_ranking_report",
      {
        p_options: {
          type: "RANKING",
          startMonth: month,
          endMonth: month,
          includePrebend: true,
          includeTransfer: true,
          includeInactive: false,
        },
      },
      (r) => r.units.length === 38 && r.units.every((u) => a.boxes.some((b) => b.unit === u.id)),
    );
  if (op === "report")
    return fn(
      "get_finance_report",
      { ...args, p_options: { type: "SYNTHETIC", month } },
      (r) => r.month === month && r.type === "SYNTHETIC",
    );
  const headers = { cookie: actor.cookie, origin: base };
  if (op === "page")
    return {
      uri: base + "/financeiro/lancamentos?unidade=" + unit + "&mes=" + month,
      headers,
      validate: (b) => b.includes("Oferta de culto"),
    };
  if (op === "pdf")
    return {
      uri: base + "/api/finance/reports/pdf",
      headers,
      data: { type: "ANALYTIC", month, congregationId: unit },
      validate: (b) => b.subarray(0, 5).toString() === "%PDF-",
    };
  assert.ok(["transfer", "record", "receipt", "expense"].includes(op));
  const cents = 123 + i,
    key = randomUUID(),
    transfer = op === "transfer",
    expense = op === "expense",
    receipt = op === "receipt";
  const command = {
    operationKey: key,
    congregationId: unit,
    date: day,
    ...(transfer
      ? { kind: "TRANSFER", sourceCashboxId: box.cash, targetCashboxId: box.target, amountCents: cents }
      : {
          kind: "RECORD",
          mode: "SINGLE",
          cashboxId: box.cash,
          direction: expense ? "EXPENSE" : "INCOME",
          paymentMethodId: a.cashMethod,
          contributor: { kind: "COLLECTIVE" },
          issueReceipt: receipt,
          items: [
            {
              amountCents: cents,
              categoryId: expense ? a.expenseId : a.offeringId,
              departmentId: a.departmentId,
            },
          ],
        }),
  };
  return fn(
    "execute_finance_command",
    { p_payload: command },
    (r) =>
      !!r.operationId &&
      !r.replayed &&
      r.revision === 1 &&
      (transfer ? !!r.transferId : r.transactionIds.length === 1) &&
      !!r.receiptId === receipt,
    {
      key,
      church: a.church,
      actor: actor.actor,
      cash: box.cash,
      target: transfer ? box.target : null,
      cents: expense || transfer ? -cents : cents,
      receipt,
    },
  );
}
async function send(req, signal) {
  const t = performance.now();
  let status = 0,
    bytes = 0;
  try {
    const r = await fetch(req.uri, {
      method: req.data ? "POST" : "GET",
      headers: { ...req.headers, "Content-Type": "application/json" },
      body: req.data ? JSON.stringify(req.data) : undefined,
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
      redirect: "error",
    });
    status = r.status;
    const b = Buffer.from(await r.arrayBuffer());
    bytes = b.length;
    const ok = r.ok && !!req.validate(b);
    return { ms: round(performance.now() - t), status, ok, bytes };
  } catch (e) {
    return {
      ms: round(performance.now() - t),
      status,
      ok: false,
      bytes,
      reason: e.name === "TimeoutError" ? "timeout" : "transport-or-validation",
    };
  }
}
function snapshot() {
  return JSON.parse(
    sql(`select json_build_object(
  'ops',(select count(*) from public.financial_operations),
  'ledger',(select count(*) from public.financial_ledger_entries),
  'rev',(select count(*) from public.financial_transaction_revisions),
  'receipts',(select count(*) from public.financial_receipts),
  'balances',(select json_object_agg(id,(current_balance*100)::bigint) from public.financial_cashboxes),
  'deadlocks',(select deadlocks from pg_stat_database where datname=current_database()))`),
  );
}
function reconcile(before, writes) {
  const after = snapshot();
  const balances = { ...before.balances };
  for (const w of writes) {
    balances[w.cash] += w.cents;
    if (w.target) balances[w.target] -= w.cents;
  }
  const expected = {
    ...before,
    balances,
    ops: before.ops + writes.length,
    ledger: before.ledger + writes.length + writes.filter((w) => w.target).length,
    rev: before.rev + writes.length,
    receipts: before.receipts + writes.filter((w) => w.receipt).length,
  };
  assert.ok(
    Object.keys(expected).every((k) =>
      k === "balances"
        ? Object.keys(balances).length === Object.keys(after.balances).length &&
          Object.keys(balances).every((b) => after.balances[b] === balances[b])
        : after[k] === expected[k],
    ),
    "Reconciliation difference",
  );
  if (writes.length) {
    const keys = writes.map((w) => "(" + [w.church, w.actor, w.key].map(id).join(",") + ")").join(",");
    const count = sql(`select count(*) from public.financial_operations where result is not null and
   (church_id,created_by,operation_key) in (${keys})`);
    assert.equal(Number(count), writes.length);
  }
  check();
  return {
    confirmed: after.ops - before.ops,
    entries: after.ledger - before.ledger,
    revisions: after.rev - before.rev,
    receipts: after.receipts - before.receipts,
    checks: 12,
    balanced: true,
  };
}
async function smoke(env, f, list) {
  check();
  const before = snapshot(),
    writes = [],
    metrics = {};
  for (const op of [
    "list",
    "search",
    "bank",
    "overview",
    "report",
    "ranking",
    "page",
    "pdf",
    "record",
    "expense",
    "receipt",
    "transfer",
    "second",
  ]) {
    const req = request(
      env,
      f,
      list,
      op === "second" ? "twoChurches" : "oneBox",
      op === "second" ? "record" : op,
      op === "second" ? 1 : 0,
    );
    const v = await send(req, new AbortController().signal);
    console.log("F7 probe", op, v.ok, v.status, v.ms);
    assert.ok(v.ok, "Probe failed");
    if (req.expected) writes.push(req.expected);
    metrics[op] = v;
  }
  const verified = reconcile(before, writes);
  write("tmp/f7-smoke.json", { metrics, verified });
  console.log("F7 smoke checked", verified.confirmed);
}

const stateFile = "tmp/f7-screen.json";
const labels = [
  "execute_finance_command",
  "list_finance_transactions",
  "get_finance_overview",
  "get_finance_ranking_report",
  "get_finance_report",
  "list_finance_bank_imports",
  "lookup_finance_contributors",
  "get_my_access_context",
  "list_finance_units",
  "get_finance_entry_catalogs",
];
function counters() {
  return JSON.parse(
    sql(`with labels as (select unnest(array['${labels.join("','")}']) as label),
 totals as (select label,coalesce(sum(calls),0) n,coalesce(sum(total_exec_time),0) ms,
 coalesce(sum(shared_blks_hit),0) hit,coalesce(sum(shared_blks_read),0) reads,coalesce(sum(temp_blks_written),0) temp
 from labels left join extensions.pg_stat_statements s on s.userid='authenticated'::regrole and
 s.dbid=(select oid from pg_database where datname=current_database()) and position(label in s.query)>0 group by label)
 select json_build_object('epoch',stats_reset,'evict',dealloc,'rpc',(select json_object_agg(label,json_build_array(n,ms,hit,reads,temp)) from totals))
 from extensions.pg_stat_statements_info`),
  );
}
function diff(a, b) {
  assert.ok(a.epoch === b.epoch && a.evict === b.evict, "Stat counters changed");
  return Object.fromEntries(labels.map((k) => [k, b.rpc[k].map((x, i) => round(x - a.rpc[k][i]))]));
}
function monitor(before, cancel) {
  // One pending sample at most, no query text or arguments in observations.
  const query = `select count(*) filter(where backend_type='client backend'), current_setting('max_connections')::int-
 current_setting('superuser_reserved_connections')::int-current_setting('reserved_connections')::int,
 coalesce((select round(max(extract(epoch from clock_timestamp()-waitstart)*1000)) from pg_locks where not granted),0),
 (select deadlocks from pg_stat_database where datname=current_database()),
 count(*) filter(where wait_event_type='Lock'),count(*) filter(where state='active' and pid<>pg_backend_pid() and backend_type='client backend')
 from pg_stat_activity`;
  const child = spawn(
    "docker",
    [
      ...docker,
      "sh",
      "-c",
      `while read -r step; do
   head -1 /proc/stat
   head -4 /proc/meminfo
   psql -XqAt -U postgres -d postgres -v ON_ERROR_STOP=1 -c "${query}" || exit 2
 done`,
    ],
    { stdio: ["pipe", "pipe", "ignore"] },
  );
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  let prior,
    hot = 0,
    last,
    stopped = false,
    active = false;
  const samples = [];
  async function one() {
    child.stdin.write("sample\n");
    const line = async () => {
      const v = await lines.next();
      assert.ok(!v.done);
      return v.value;
    };
    const cpu = (await line()).trim().split(/\s+/).slice(1, 9).map(Number);
    const mem = async () => Number((await line()).split(/\s+/)[1]);
    const kb = await mem();
    await mem();
    const avail = await mem();
    await mem();
    const [clients, limit, waitMs, d, locks, busy] = (await line()).split("|").map(Number);
    const total = cpu.reduce((a, b) => a + b),
      idle = cpu[3] + cpu[4],
      ts = performance.now();
    const pct = prior && total > prior.total ? 100 * (1 - (idle - prior.idle) / (total - prior.total)) : null;
    const row = {
      cpu: pct === null ? null : round(pct),
      free: round((100 * avail) / kb),
      availableMiB: round(avail / 1024),
      clients,
      limit,
      waitMs,
      deadlocks: d - before.deadlocks,
      locks,
      busy,
    };
    if (pct > 85 && prior) hot += ts - prior.ts;
    else hot = 0;
    prior = { total, idle, ts };
    samples.push(row);
    last = row;
    const reason = guard(row);
    if (reason || hot >= 5000) cancel(reason ?? "cpu");
    return row;
  }
  let timer, watchdog, pending;
  return {
    async start() {
      const row = await one();
      timer = setInterval(() => {
        if (!active && !stopped) {
          active = true;
          pending = one()
            .catch(() => cancel("monitor"))
            .finally(() => {
              active = false;
            });
        }
      }, 300);
      watchdog = setInterval(() => {
        if (performance.now() - prior.ts > 2200) cancel("stale telemetry");
      }, 350);
      return row;
    },
    async close() {
      stopped = true;
      clearInterval(timer);
      clearInterval(watchdog);
      await pending;
      child.stdin.end();
    },
    current: () => last,
    result() {
      const max = (k) => Math.max(...samples.map((x) => x[k]));
      const cpus = samples.map((s) => s.cpu).filter(Number.isFinite);
      assert.ok(cpus.length);
      return {
        samples: samples.length,
        meanCpu: round(cpus.reduce((a, b) => a + b) / cpus.length),
        peakCpu: max("cpu"),
        minFree: Math.min(...samples.map((s) => s.free)),
        minAvailableMiB: Math.min(...samples.map((s) => s.availableMiB)),
        maxClients: max("clients"),
        maxActive: max("busy"),
        maxWaiting: max("locks"),
        maxWaitMs: max("waitMs"),
        end: last,
      };
    },
  };
}
function serverResources() {
  const pid = execFileSync("lsof", ["-nP", "-t", "-iTCP:3275", "-sTCP:LISTEN"], { encoding: "utf8" }).trim();
  assert.ok(/^\d+$/.test(pid));
  const cwd = execFileSync("lsof", ["-a", "-p", pid, "-d", "cwd", "-Fn"], { encoding: "utf8" });
  assert.ok(cwd.split("\n").includes("n" + process.cwd()), "Unexpected local application");
  const [kb, time] = execFileSync("ps", ["-p", pid, "-o", "rss=,time="], { encoding: "utf8" })
    .trim()
    .split(/\s+/);
  const cpuMs = round(
    time
      .split(":")
      .map(Number)
      .reduce((s, v) => s * 60 + v, 0) * 1000,
  );
  return { rssMiB: round(kb / 1024), cpuMs };
}
async function tier(env, fixture, list, n) {
  const app = serverResources();
  const prior = existsSync(stateFile) ? read(stateFile) : [];
  const last = prior.at(-1);
  if (last?.stop === "recovery" && !last.review) {
    const review = read("tmp/f7-recovery-" + last.n + ".json");
    assert.ok(review.n === last.n && review.safe);
    last.review = review;
  }
  assert.ok(
    acceptable(
      n,
      prior.map((x) => ({ ...x, passed: x.passed || x.review?.safe === true })),
    ) && existsSync("tmp/f7-smoke.json"),
    "Respect the order and stop rules",
  );
  const file = "tmp/f7-tier-" + n + ".json";
  assert.ok(!existsSync(file), "Retain previous results");
  assert.ok(fixture.marks.at(-1).ops === 12000);
  check();
  const before = snapshot();
  const start = counters(),
    rows = [],
    waves = [],
    writes = [];
  const controller = new AbortController();
  let stop = null,
    inFlight = 0,
    peak = 0;
  function cancel(reason) {
    if (!stop) {
      stop = reason;
      controller.abort();
    }
  }
  process.once("SIGINT", () => cancel("operator"));
  const timeout = setTimeout(() => cancel("time"), 65000);
  const observer = monitor(before, cancel);
  const begin = performance.now();
  let reference, recovery, baseline;
  const probe = async () => {
    const req = request(env, fixture, list, "oneBox", "list", 0);
    const r = await send(req, controller.signal);
    if (!r.ok) cancel("probe");
    return r.ms;
  };
  const progress = { n, passed: false, waves };
  write(file, progress);
  try {
    reference = await observer.start();
    if (reference.free < 15 || reference.clients > 0.65 * reference.limit) cancel("insufficient headroom");
    if (!stop) baseline = [await probe(), await probe(), await probe()];
    let lastWave = -Infinity;
    for (const { name, ops } of schedule(n)) {
      if (stop) break;
      const pause = 3000 - (performance.now() - lastWave);
      if (pause > 0) await wait(pause);
      if (stop) break;
      const batch = ops.map((op, i) => request(env, fixture, list, name, op, i));
      lastWave = performance.now();
      const waveRows = [];
      let high = 0;
      await Promise.all(
        batch.map(async (req, i) => {
          if (name === "routine") await wait(Math.floor((i * 1200) / n));
          if (stop) return;
          inFlight++;
          high = Math.max(high, inFlight);
          const r = await send(req, controller.signal);
          inFlight--;
          const row = { op: ops[i], wave: name, ...r };
          rows.push(row);
          waveRows.push(row);
          if (!r.ok) {
            cancel("failed " + ops[i] + " " + r.status);
            return;
          }
          if (req.expected) writes.push(req.expected);
        }),
      );
      peak = Math.max(peak, high);
      const ms = round(performance.now() - lastWave);
      if (waveRows.length)
        waves.push({ name, ms, peak: high, ...aggregate(waveRows, ms), last: observer.current() });
      write(file, { ...progress, stop, rows });
      console.log("F7 wave", n, name, waveRows.length, ms, stop ?? "ok");
    }
    if (!stop) {
      const end = performance.now();
      do {
        await wait(1000);
        const response = observer.current();
        if (
          response.locks === 0 &&
          response.busy === 0 &&
          response.clients <= Math.ceil(reference.clients * 1.2)
        ) {
          const post = [await probe(), await probe(), await probe()];
          recovery = { ms: round(performance.now() - end), post, observation: response };
          break;
        }
      } while (!stop && performance.now() - end < 20000);
      if (!recovery) cancel("recovery");
    }
  } finally {
    clearTimeout(timeout);
    await observer.close();
  }
  const span = round(performance.now() - begin);
  const elapsed = round(waves.reduce((a, b) => a + b.ms, 0));
  Object.assign(progress, {
    stop,
    span,
    elapsed,
    peak,
    reference,
    baseline,
    recovery,
    telemetry: observer.result(),
    rows,
  });
  write(file, progress);
  const endApp = serverResources();
  progress.app = { startMiB: app.rssMiB, endMiB: endApp.rssMiB, cpuMs: round(endApp.cpuMs - app.cpuMs) };
  progress.sql = diff(start, counters());
  progress.reconciliation = reconcile(before, writes);
  const grouped = Object.groupBy(rows, (r) => r.op);
  progress.byOperation = Object.fromEntries(
    Object.entries(grouped).map(([k, v]) => [k, aggregate(v, elapsed)]),
  );
  progress.passed = !stop && rows.length === 6 * n && rows.every((r) => r.ok);
  write(file, progress);
  write(stateFile, [...prior, progress]);
  assert.ok(progress.passed, "Load tier stopped");
  console.log("F7 passed", n, writes.length, progress.telemetry.maxClients, progress.telemetry.minFree);
}

// A 20-second screen cannot establish the five-minute recovery objective.
// Keep the first stop intact, then check whether the additional clients are idle.
async function recoveryCheck(env, fixture, list) {
  const last = read(stateFile).at(-1);
  assert.ok(last.stop === "recovery" && last.rows.every((x) => x.ok) && last.reconciliation.balanced);
  const file = "tmp/f7-recovery-" + last.n + ".json";
  assert.ok(!existsSync(file));
  const since = statSync("tmp/f7-tier-" + last.n + ".json").mtimeMs;
  const observed = () =>
    JSON.parse(
      sql(`select json_build_object('clients',count(*),'busy',count(*) filter(where state is distinct from 'idle' and pid<>pg_backend_pid()),
 'locks',count(*) filter(where wait_event_type='Lock'),'pending',count(*) filter(where xact_start is not null and pid<>pg_backend_pid()),
 'deadlocks',(select deadlocks from pg_stat_database where datname=current_database()))
 from pg_stat_activity where backend_type='client backend'`),
    );
  const atRest = observed();
  assert.ok(
    !atRest.locks &&
      !atRest.pending &&
      !atRest.busy &&
      atRest.clients < last.reference.limit * 0.65 &&
      resources().free >= 15,
  );
  const samples = [];
  for (let i = 0; i < 3; i++) {
    const r = await send(request(env, fixture, list, "oneBox", "list", 0), new AbortController().signal);
    assert.ok(r.ok);
    samples.push(r.ms);
  }
  await wait(1000);
  const after = observed();
  check();
  const elapsedUpperMs = round(Date.now() - since + last.span);
  const safe =
    !after.busy &&
    !after.locks &&
    !after.pending &&
    !after.deadlocks &&
    after.clients <= atRest.clients + 1 &&
    after.clients < last.reference.limit * 0.65 &&
    Math.max(...samples) < 1500;
  const review = {
    n: last.n,
    atRest,
    after,
    samples,
    elapsedUpperMs,
    safe,
    withinClientGoal: elapsedUpperMs <= 300000 && after.clients <= last.reference.clients * 1.2,
  };
  write(file, review);
  console.log(
    "F7 recheck",
    last.n,
    atRest.clients,
    after.clients,
    elapsedUpperMs,
    safe,
    review.withinClientGoal,
  );
}

// A-B-B-A. Identical 40-session read bursts. Four ranking calls are replaced
// by four additional synthetic reports in B. Never omit them in the main run.
async function contrast(env, fixture, list) {
  const file = "tmp/f7-contrast.json";
  const prior = read(stateFile);
  assert.ok(!existsSync(file) && prior.at(-1).n === 100 && prior.at(-1).passed);
  const controller = new AbortController(),
    before = snapshot(),
    server = serverResources();
  const observer = monitor(before, () => controller.abort());
  const timer = setTimeout(() => controller.abort(), 30000);
  const trials = [];
  try {
    const initial = await observer.start();
    assert.ok(initial.free >= 15 && initial.clients <= initial.limit * 0.65);
    for (const useRanking of [true, false, false, true]) {
      assert.ok(!controller.signal.aborted && observer.current().free >= 15);
      const ops = schedule(40)[3].ops.map((op) => (op === "transfer" ? "list" : op));
      const reqs = ops.map((op, i) =>
        request(env, fixture, list, "closing", op === "ranking" && !useRanking ? "report" : op, i),
      );
      assert.ok(reqs.every((x) => !x.expected));
      const start = counters(),
        t = performance.now();
      const rows = await Promise.all(
        reqs.map(async (req, i) => {
          const r = await send(req, controller.signal);
          if (!r.ok) controller.abort();
          return { ...r, op: ops[i] };
        }),
      );
      const elapsed = round(performance.now() - t);
      assert.ok(rows.every((r) => r.ok) && !controller.signal.aborted);
      const rest = rows.filter((r) => r.op !== "ranking");
      const metrics = {
        useRanking,
        elapsed,
        all: aggregate(rows, elapsed),
        unchanged: aggregate(rest, elapsed),
        four: aggregate(
          rows.filter((r) => r.op === "ranking"),
          elapsed,
        ),
        sql: diff(start, counters()),
      };
      trials.push(metrics);
      console.log("F7 contrast", useRanking, elapsed, metrics.unchanged.mean);
      await wait(3000);
      const last = observer.current();
      assert.ok(
        !controller.signal.aborted &&
          !last.locks &&
          !last.busy &&
          last.clients <= Math.ceil(initial.clients * 1.2),
      );
    }
  } finally {
    clearTimeout(timer);
    await observer.close();
  }
  const end = serverResources();
  const verified = reconcile(before, []);
  write(file, { trials, verified, telemetry: observer.result(), cpuMs: round(end.cpuMs - server.cpuMs) });
}
