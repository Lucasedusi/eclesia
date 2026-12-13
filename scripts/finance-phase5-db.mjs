// Single-session functional diagnostics, scoped to the disposable local archive.
import assert from "node:assert/strict";
import { spawnSync, execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { z } from "zod";

const docker = ["--context", "colima-eclesia"];
assert.match(readFileSync("supabase/config.toml", "utf8"), /^project_id\s*=\s*"eclesiaf3"$/m);
assert.ok(!existsSync("supabase/.temp/project-ref") &&
  !readdirSync(".").some(name => name.startsWith(".env") && name !== ".env.example"));
assert.match(execFileSync("docker", ["context", "inspect", "colima-eclesia", "--format", "{{.Endpoints.docker.Host}}"],
  { encoding: "utf8" }).trim(), /^unix:\/\/.*\/eclesia\/docker.sock$/);
const f = JSON.parse(readFileSync("tmp/finance-e2e-fixture.json", "utf8"));
const [c, hq, unit, actor, member] = [f.churchId, f.headquartersId, f.unitId, f.sessions.admin, f.memberId].map(id => z.uuid().parse(id));
const auth = `set local "request.jwt.claim.sub"='${actor}'; set local role authenticated;`;
const quote = value => "'" + JSON.stringify(value).replaceAll("'", "''") + "'::jsonb";
const command = ["exec", "-i", "supabase_db_eclesiaf3", "psql", "-XqAt", "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=terse", "-U", "supabase_admin", "-d", "postgres"];
function run(label, input) {
  const r = spawnSync("docker", [...docker, ...command], {
    encoding: "utf8", maxBuffer: 96 * 1024 * 1024, timeout: 160000,
    input: `begin;set local lock_timeout='2s';set local statement_timeout='120s';set local jit=off;
      ${input}
      rollback;`,
  });
  if (r.status !== 0) {
    const reason = r.stderr?.match(/ERROR:\s+([A-Z_]{3,}|[a-z ]{3,50})/)?.[1];
    throw new Error(label + " " + (reason ?? "database error"));
  }
  return r;
}
const rank = (months, inactive = false) => `public.get_finance_ranking_report('${c}',${quote({
  type: "RANKING", startMonth: "2026-10",
  endMonth: new Date(Date.UTC(2026, 8 + months, 1)).toISOString().slice(0, 7),
  includePrebend: true, includeTransfer: true, includeInactive: inactive,
})})`;
function size(units) {
  return units < 38 ? `update public.congregations set status='INACTIVE' where church_id='${c}' and id in (
    select id from public.congregations where church_id='${c}' and deleted_at is null order by is_headquarters desc,id offset ${units});`
    : units > 38 ? `insert into public.congregations(id,church_id,name,is_headquarters,region_id)
       select md5('${c}'||n)::uuid,'${c}','Fase cinco '||n,false,region_id
       from public.congregations cross join generate_series(39,${units}) n where id='${unit}' and church_id='${c}';` : "";
}
const memberFixture = JSON.parse(readFileSync("tmp/member-reports/fixture.json","utf8"));
const person = z.uuid().parse(memberFixture.members[0]), church = z.uuid().parse(memberFixture.churches[0]);
const offering = z.uuid().parse(f.offeringId);
// Independent totals from base rows, never from the RPC being checked. The
// aggregates stay in the private test directory and are not included in plans.
function reference() {
  const r = run("reference",`
    with tx as (select * from public.financial_transactions where church_id='${c}' and deleted_at is null and status='CONFIRMED'),
    entries as (select * from public.financial_ledger_entries where church_id='${c}' and deleted_at is null),
    periods(label,unit_id,from_day,to_day) as (values
      ('monthly','${hq}'::uuid,date '2026-11-01',date '2026-12-01'),
      ('day','${hq}',date '2026-11-02',date '2026-11-03'),
      ('oct','${unit}',date '2026-10-01',date '2026-11-01'),
      ('nov','${unit}',date '2026-11-01',date '2026-12-01')),
    amounts as (
      select label,json_build_array(
       (select coalesce(sum(amount),0) from entries where congregation_id=unit_id and financial_date<from_day),
       (select coalesce(sum(amount),0) from tx where congregation_id=unit_id and transaction_type='INCOME' and transaction_date>=from_day and transaction_date<to_day),
       (select coalesce(sum(amount),0) from tx where congregation_id=unit_id and transaction_type='EXPENSE' and transaction_date>=from_day and transaction_date<to_day),
       (select coalesce(sum(amount),0) from entries where congregation_id=unit_id and financial_date<to_day)
      ) amounts from periods),
    members as (select * from public.financial_transactions where church_id='${church}' and member_id='${person}' and deleted_at is null),
    ranked as (select id from public.congregations where church_id='${c}' and status='ACTIVE' and deleted_at is null)
    select json_build_object(
      'periods',(select json_object_agg(label,amounts) from amounts),
      'ranking',(select json_agg(json_build_array(
        (select coalesce(sum(amount),0) from tx where congregation_id=u.id and transaction_type='INCOME' and transaction_date between '2026-10-01' and '2026-11-30'),
        (select coalesce(sum(amount),0) from tx where congregation_id=u.id and transaction_type='EXPENSE' and transaction_date between '2026-10-01' and '2026-11-30'),
        (select coalesce(sum(amount),0) from entries where congregation_id=u.id and financial_date<'2026-12-01')
      )) from ranked u),
      'deliveries',(select count(distinct congregation_id) from public.report_deliveries where church_id='${c}' and deleted_at is null and reference_month=11 and reference_year=2026 and delivered_at is not null),
      'category',(select coalesce(sum(amount),0) from tx where congregation_id='${hq}' and category_id='${offering}' and transaction_type='INCOME' and transaction_date between '2026-10-01' and '2026-11-30'),
      'receipt',(select amount from public.financial_receipts where church_id='${c}' and congregation_id='${unit}' and deleted_at is null and cancelled_at is null order by issued_at,id limit 1),
      'member',(select json_build_array(coalesce(sum(amount) filter(where status='CONFIRMED' and transaction_type='INCOME'),0),
        coalesce(sum(amount) filter(where status='CONFIRMED' and transaction_type='EXPENSE'),0),
        coalesce(sum(amount) filter(where status='CANCELLED'),0),coalesce(sum(amount) filter(where status not in ('CANCELLED','CONFIRMED')),0)) from members),
      'sheet',(select json_agg(json_build_array(transaction_date,amount)) from members));`);
  writeFileSync("tmp/phase5-reference.json",JSON.stringify(JSON.parse(r.stdout)),{mode:0o600});
}
reference();
if(process.argv[2]==="reference") process.exit(0);
const out = { ranking: [], plans: {}, indexes: [] };
const save = () => writeFileSync("tmp/phase5-db.json", JSON.stringify(out, null, 2) + "\n");
function benchmarkRank(n, months) {
  const r = run("ranking", size(n) + auth + `do $$
  declare r jsonb; started timestamptz:=clock_timestamp(); elapsed numeric;
  begin
    r:=${rank(months)};
    elapsed:=round(extract(epoch from clock_timestamp()-started)*1000,2);
    assert jsonb_array_length(r->'units')=${n};
    assert not exists(select from jsonb_array_elements(r->'units') u where jsonb_array_length(u#>'{report,months}')<>${months});
    raise notice 'METRIC %',json_build_object('ms',elapsed,'bytes',octet_length(r::text),
      'signature',md5(regexp_replace(r::text,'"generatedAt": "[^"]+"','"generatedAt": "fixed"','g')));
  exception when raise_exception then
    if sqlerrm<>'REPORT_TOO_LARGE' or ${n * months}<=3000 then raise;end if;
    raise notice 'METRIC %',json_build_object('rejected',true,'ms',round(extract(epoch from clock_timestamp()-started)*1000,2));
  end$$;`);
  const value = JSON.parse(r.stderr.match(/METRIC (.+)/)[1]);
  assert.equal(Boolean(value.rejected), n * months > 3000);
  out.ranking.push({ units: n, months, ...value });
  console.log("ranking", n, months, value.ms);
  save();
}
function capture(name, expression, setup = "") {
  const r = run(name, setup + `
    set local auto_explain.log_format='json';
    set local auto_explain.log_level='notice';
    set local auto_explain.log_analyze=on;
    set local auto_explain.log_timing=off;
    set local auto_explain.log_buffers=on;
    set local auto_explain.log_parameter_max_length=0;
    set local auto_explain.log_nested_statements=on;
    set local log_min_messages=error;
    set local auto_explain.log_min_duration=0;
    ${auth}
    select pg_column_size(${expression});`);
  // Parse in memory. Never persist SQL, bound parameters or row contents.
  const plans = [];
  for (const part of r.stderr.split(/NOTICE:\s+duration: /).slice(1)) {
    const offset = part.indexOf("{");
    const plan = JSON.parse(part.slice(offset, part.lastIndexOf("}") + 1)).Plan;
    const stats = { ms: Number.parseFloat(part), cost: plan["Total Cost"], estimated: plan["Plan Rows"], actual: plan["Actual Rows"],
      hits: plan["Shared Hit Blocks"], reads: plan["Shared Read Blocks"], tempWrites: plan["Temp Written Blocks"],
      loops: 0, memoryKB: 0, diskKB: 0, sorts: 0, nodes: [] };
    function visit(node) {
      stats.loops = Math.max(stats.loops, node["Actual Loops"] ?? 0);
      stats.memoryKB = Math.max(stats.memoryKB, node["Peak Memory Usage"] ?? 0,
        node["Sort Space Type"] === "Memory" ? node["Sort Space Used"] : 0);
      if (node["Sort Method"]) stats.sorts++;
      if (node["Sort Space Type"] === "Disk") stats.diskKB += node["Sort Space Used"];
      if (node["Relation Name"] || node["Sort Method"]) stats.nodes.push([
        node["Node Type"], node["Relation Name"] ?? node["Sort Method"], node["Plan Rows"], node["Actual Rows"], node["Actual Loops"],
      ]);
      for (const child of node.Plans ?? []) visit(child);
    }
    visit(plan);
    plans.push(stats);
  }
  assert.ok(plans.length && plans.some(p => p.nodes.length), "missing internal plans for " + name);
  const outer = plans.pop();
  out.plans[name] = { outer, nested: plans.length, internal: plans.filter(p => p.nodes.length)
    .sort((a, b) => b.ms - a.ms).slice(0, 3) };
  console.log(name, outer.ms, plans.length);
  save();
}
if (process.argv[2] !== "rank") {
  capture("units", `public.list_finance_units('${c}')`);
  capture("list", `public.list_finance_transactions('${c}','${unit}','{"month":"2026-10"}')`);
  capture("search", `public.list_finance_transactions('${c}','${unit}','{"month":"2026-10","search":"teste"}')`);
  capture("member", `public.get_member_finance_page('${c}','${member}','{}',1,false)`);
  capture("boxes", `public.get_finance_daily_report_for_boxes('${c}','2026-10-01',null,true,true)`);
  capture("daily", `public.get_finance_daily_cash_flow('${c}','{"date":"2026-10-01"}')`);
  capture("ranking", rank(1), size(1));
  capture("bank", `public.list_finance_bank_imports('${c}','${unit}',null,1)`);
  for (const table of ["financial_transactions", "financial_ledger_entries", "finance_bank_import_items"]) {
    const v = run("indexes", `create temp table bare (like public.${table} including defaults);
      create temp table indexed (like public.${table} including defaults including indexes);
      create temp table sample as select * from public.${table} where church_id='${c}' limit 1000;
      do $$ declare target text; t timestamptz; timings jsonb:='[]';
      begin
        foreach target in array array['bare','indexed','indexed','bare','bare','indexed'] loop
          execute format('truncate pg_temp.%I',target);
          t:=clock_timestamp();
          execute format('insert into pg_temp.%I select * from pg_temp.sample',target);
          timings:=timings||jsonb_build_array(round(extract(epoch from clock_timestamp()-t)*1000,2));
        end loop;
        raise notice 'METRIC %',json_build_object('rows',(select count(*) from sample),'ms',timings,
          'indexBytes',pg_indexes_size('pg_temp.indexed'),'tableBytes',pg_table_size('pg_temp.indexed'),
          'inventory',(select json_agg(json_build_object('index',indexrelname,'unique',i.indisunique,'reads',idx_scan,
            'bytes',pg_relation_size(indexrelid),'partial',indpred is not null)) from pg_stat_user_indexes s
            join pg_index i using(indexrelid) where relid='public.${table}'::regclass));
      end $$;`);
    out.indexes.push({ table, ...JSON.parse(v.stderr.match(/METRIC (.+)/)[1]) });
    save();
  }
}
for (const n of [1, 10, 38]) for (const months of [1, 12, 36]) benchmarkRank(n, months);
benchmarkRank(50, 60);
benchmarkRank(51, 60);
run("invalid range", auth + `do $$ begin
  perform ${rank(0)};
  raise exception 'EMPTY_RANGE';
exception when invalid_parameter_value then null;end $$;`);
console.log("SQL scenarios verified");
