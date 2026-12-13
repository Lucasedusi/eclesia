// Functional races only. Three interactive backends in a disposable, unlinked lab.
// Never use a connection string, .env, customer identity or an existing financial unit.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomUUID as uuid } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";

assert.match(readFileSync("supabase/config.toml", "utf8"), /^project_id\s*=\s*"eclesiaf3"$/m);
assert.ok(!existsSync("supabase/.temp/project-ref") &&
  !readdirSync(".").some(name => name.startsWith(".env") && name !== ".env.example"));
const context = "colima-eclesia";
const endpoint = execFileSync("docker", ["context", "inspect", context, "--format", "{{.Endpoints.docker.Host}}"], { encoding: "utf8" });
assert.match(endpoint.trim(), /^unix:\/\/.*\/eclesia\/docker.sock$/);
const sessions = [];
const sql = value => "'" + String(value).replaceAll("'", "''") + "'";
const json = value => sql(JSON.stringify(value)) + "::jsonb";

async function session() {
  const p = spawn("docker", ["--context", context, "exec", "-i", "supabase_db_eclesiaf3",
    "psql", "-XqAt", "-U", "postgres", "-d", "postgres", "-v", "VERBOSITY=terse"]);
  sessions.push(p);
  p.stderr.resume(); // Never print provider errors, SQL or row contents.
  const lines = createInterface({ input: p.stdout })[Symbol.asyncIterator]();
  async function query(statement, expected = "OK") {
    p.stdin.write(statement.trim().replace(/;$/, "") + ";\n\\echo END :SQLSTATE :LAST_ERROR_MESSAGE\n");
    let row = "";
    for (;;) {
      const { done, value } = await lines.next();
      assert.ok(!done, "Disconnected local database");
      if (!value.startsWith("END ")) {
        row = value;
        continue;
      }
      const [, state, reason] = value.split(" ");
      const status = state === "00000" ? "OK" : /^[A-Z_]{3,50}$/.test(reason) ? reason : state;
      assert.equal(status, expected);
      return expected === "OK" ? row : status;
    }
  }
  const pid = Number(await query("set statement_timeout='15s'; set idle_in_transaction_session_timeout='25s'; select pg_backend_pid()"));
  assert.ok(Number.isSafeInteger(pid) && pid > 0);
  return { pid, query };
}

const results = [];
const churches = [uuid(), uuid()], units = [uuid(), uuid()], users = [uuid(), uuid()];
const [c, other] = churches, [unit, elsewhere] = units, [admin, operator] = users;
const as = actor => `set local role authenticated; set local "request.jwt.claim.sub" = '${actor}'`;
const execute = (cmd, church = c) => `select public.execute_finance_command('${church}',${json(cmd)})`;
const op = (kind, attrs) => ({ kind, operationKey: uuid(), congregationId: unit, ...attrs });
const date = "2026-12-10";
const reason = "Conferência fictícia";
let a, b, observer;
async function actorQuery(actor, statement) {
  await a.query("begin; " + as(actor));
  const r = await a.query(statement);
  await a.query("commit");
  return JSON.parse(r);
}
async function snapshot(church = c) {
  const where = `church_id='${church}'`;
  return JSON.parse(await observer.query(`select json_build_object(
    'operations',(select count(*) from public.financial_operations where ${where} and result is not null),
    'ledger',(select count(*) from public.financial_ledger_entries where ${where}),
    'reversals',(select count(*) from public.financial_ledger_entries where ${where} and reverses_entry_id is not null),
    'liveReceipts',(select count(*) from public.financial_receipts where ${where} and receipt_status='ISSUED'),
    'receipts',(select count(*) from public.financial_receipts where ${where}),
    'revisions',(select count(*) from public.financial_transaction_revisions where ${where}),
    'balanceCents',(select coalesce(sum(current_balance)*100,0) from public.financial_cashboxes where ${where}),
    'ledgerCents',(select coalesce(sum(amount)*100,0) from public.financial_ledger_entries where ${where})
  )`));
}
async function barrier(blocker, waiter) {
  const deadline = Date.now() + 5000;
  do {
    const wait = await observer.query(`select round(extract(epoch from clock_timestamp()-waitstart)*1000,2)
      from pg_locks where not granted and waitstart is not null and pid=${waiter.pid} and ${blocker.pid}=any(pg_blocking_pids(pid))`);
    if (wait) return Number(wait);
  } while (Date.now() < deadline);
  throw new Error("Expected lock not observed");
}
const delta = (before, after) => Object.fromEntries(Object.keys(before).map(k => [k, after[k] - before[k]]));
async function race(name, first, second, expected, options = {}) {
  console.log("Check", name);
  const before = await snapshot();
  await a.query("begin; " + as(admin));
  await b.query("begin; " + as(options.sameActor ? admin : operator));
  const started = performance.now();
  const r1 = JSON.parse(await a.query(first));
  const firstMs = Number((performance.now() - started).toFixed(2));
  if (options.during) await options.during();
  const pending = b.query(second, options.error).then(row => ({ row }), error => ({ error }));
  const blockedMs = options.independent ? null : await barrier(a, b);
  if (options.independent) await pending;
  await a.query("commit");
  const reply = await pending;
  if (reply.error) throw reply.error;
  await b.query(options.error ? "rollback" : "commit");
  const r2 = options.error ? reply.row : JSON.parse(reply.row);
  const elapsedMs = Number((performance.now() - started).toFixed(2));
  const changes = delta(before, await snapshot());
  assert.equal(changes.balanceCents, changes.ledgerCents);
  for (const [k, v] of Object.entries(expected)) assert.equal(changes[k], v, name + " " + k + " got " + changes[k]);
  results.push({ name, intentions: options.intentions ?? 2, commands: 2,
    outcomes: ["OK", options.error ?? (r2.replayed ? "REPLAY" : "OK")], firstMs, blockedMs, elapsedMs, ...changes });
  return [r1, r2];
}
async function catalogs(church, congregationId) {
  const save = async (entity, name, values) => (await actorQuery(admin,
    `select public.save_finance_catalog('${church}',${json({ entity, congregationId, name, ...values })})`)).id;
  const method = await save("PAYMENT_METHOD", "Espécie", { kind: "CASH" });
  const pix = await save("PAYMENT_METHOD", "Pix", { kind: "PIX" });
  const departmentId = await save("DEPARTMENT", "Tesouraria", { effectiveMonth: "2026-01", participatesInBase: true, reason });
  const categoryId = await save("CATEGORY", "Oferta", { direction: "INCOME", departmentId });
  const expense = await save("CATEGORY", "Despesa", { direction: "EXPENSE" });
  const cashbox = (name, bank = false) => save("CASHBOX", name, {
    kind: bank ? "BANK_ACCOUNT" : "CASH", openingDate: "2026-01-01", openingCents: 0, paymentMethodIds: [bank ? pix : method],
  });
  return { method, pix, categoryId, expense, departmentId, cash: await cashbox("Caixa A"),
    target: await cashbox("Caixa B"), bank: await cashbox("Banco", true) };
}

async function run() {
  [a, b, observer] = await Promise.all([session(), session(), session()]);
  assert.equal(new Set([a.pid, b.pid, observer.pid]).size, 3);
  await observer.query("begin");
  for (const user of users) {
    await observer.query(`insert into auth.users(id,email) values ('${user}','finance-${user}@example.invalid')`);
    await observer.query(`insert into public.profiles(id,full_name,status) values ('${user}','Finance test','ACTIVE')
      on conflict(id) do update set status='ACTIVE'`);
  }
  for (const [i, church] of churches.entries()) {
    await observer.query(`insert into public.churches(id,name) values ('${church}','Fase 3 ${church}')`);
    await observer.query(`insert into public.congregations(id,church_id,name,is_headquarters)
      values ('${units[i]}','${church}','Sede',true)`);
    for (const user of users) await observer.query(`insert into public.user_church_access(profile_id,church_id,role,access_scope,status)
      values ('${user}','${church}','ADMIN','CHURCH','ACTIVE')`);
  }
  await observer.query("commit");
  const x = await catalogs(c, unit), y = await catalogs(other, elsewhere);
  const record = (value, box = x.cash, cat = x, congregationId = unit) => op("RECORD", {
    congregationId, mode: "SINGLE", direction: value < 0 ? "EXPENSE" : "INCOME", date,
    cashboxId: box, paymentMethodId: box === cat.bank ? cat.pix : cat.method,
    contributor: { kind: "COLLECTIVE" }, issueReceipt: true,
    items: [{ categoryId: value < 0 ? cat.expense : cat.categoryId, departmentId: cat.departmentId, amountCents: Math.abs(value) }],
  });
  const pair = (name, one, two, expected, options) => race(name, execute(one), execute(two), expected, options);
  const two = { ledger: 2, operations: 2, revisions: 2, liveReceipts: 2 };
  const single = { ledger: 1, operations: 1, revisions: 1, liveReceipts: 1 };
  const balance = async id => Number(await observer.query(`select current_balance*100 from public.financial_cashboxes where id='${id}'`));
  const [one, another] = await pair("credits", record(1), record(99), { ...two, balanceCents: 100 });
  await pair("debits", record(-100), record(-1), { ...two, balanceCents: -101 });
  assert.equal(await balance(x.cash), -1);
  await pair("mixed", record(121), record(-20), { ...two, balanceCents: 101 });
  await pair("boxes", record(50), record(40, x.target), { ...two, balanceCents: 90 });
  assert.equal(await balance(x.cash), 150);
  assert.equal(await balance(x.target), 40);
  const original = record(200);
  const beforeOther = await snapshot(other);
  await race("churches", execute(original), execute({ ...record(200, y.cash, y, elsewhere), operationKey: original.operationKey }, other),
    { ...single, balanceCents: 200 }, { independent: true, sameActor: true });
  assert.deepEqual(delta(beforeOther, await snapshot(other)), { ...single, balanceCents: 200, ledgerCents: 200, receipts: 1, reversals: 0 });
  const transfer = (sourceCashboxId, targetCashboxId, amountCents) => ({ sourceCashboxId, targetCashboxId, amountCents, date });
  const [moved] = await pair("opposite-transfers", op("TRANSFER", transfer(x.cash, x.target, 22)),
    op("TRANSFER", transfer(x.target, x.cash, 10)), { ledger: 4, balanceCents: 0, revisions: 2 });
  assert.equal(await balance(x.target), 52);
  const change = (kind, id, replacement, expectedRevision = 1) => op(kind, { id, expectedRevision, reason, replacement });
  const conflict = { error: "CONFLICT" };
  await pair("transfer-correction-cancel", change("CORRECT_TRANSFER", moved.transferId, transfer(x.cash, x.target, 12)),
    change("CANCEL_TRANSFER", moved.transferId), { operations: 1, ledger: 4, balanceCents: 0, reversals: 2, revisions: 1 }, conflict);
  const amend = (id, amount, day = date, contributor = { kind: "COLLECTIVE" }) => {
    const entry = record(amount);
    return change("CORRECT_TRANSACTION", id, { date: day, referenceMonth: day.slice(0, 7), contributor, item: entry.items[0],
      cashboxId: x.cash, paymentMethodId: x.method, direction: "INCOME", issueReceipt: true });
  };
  const tx = one.transactionIds[0], id = another.transactionIds[0];
  const history = () => observer.query(`select md5(to_jsonb(r)::text) from public.financial_transaction_revisions r
    where transaction_id='${tx}' and revision=1`);
  const prior = await history();
  assert.ok(prior);
  await pair("two-editors-cross-year", amend(tx, 2, "2027-01-01"), amend(tx, 3),
    { operations: 1, ledger: 2, reversals: 1, revisions: 1, balanceCents: 1, receipts: 1, liveReceipts: 0 }, conflict);
  assert.equal(await observer.query(`select string_agg(v::text,',' order by financial_date) from (
    select financial_date,(sum(amount)*100)::int v from public.financial_ledger_entries where transaction_id='${tx}' group by 1) t`), "0,2");
  assert.equal(await history(), prior);
  assert.equal(await observer.query(`select reference_year||'-'||reference_month from public.financial_transactions where id='${tx}'`), "2027-1");
  assert.equal(await observer.query(`select receipt_status from public.financial_receipts where id='${one.receiptId}'`), "SUPERSEDED");
  const status = () => b.query(`select status from public.financial_transactions where id='${id}'`);
  await pair("cancel-read-edit", change("CANCEL_TRANSACTION", id), amend(id, 7),
    { operations: 1, ledger: 1, reversals: 1, revisions: 1, balanceCents: -99, liveReceipts: -1 },
    { ...conflict, during: async () => assert.equal(await status(), "CONFIRMED") });
  await b.query("begin; " + as(operator));
  assert.equal(await status(), "CANCELLED");
  await b.query("commit");
  const attendance = record(5);
  attendance.mode = "ATTENDANCE";
  attendance.contributor = { kind: "UNREGISTERED", name: "Pessoa Fictícia" };
  attendance.items.push(record(9).items[0]);
  const group = await actorQuery(admin, execute(attendance));
  await pair("item-attendance", change("CANCEL_TRANSACTION", group.transactionIds[0]),
    change("CANCEL_ATTENDANCE", group.attendanceId), { ledger: 1, balanceCents: -5, reversals: 1 }, conflict);
  const remainder = await actorQuery(operator, execute(change("CANCEL_ATTENDANCE", group.attendanceId, undefined, 2)));
  assert.equal(remainder.revision, 3);
  assert.equal(await observer.query(`select count(*) from public.financial_receipts
    where attendance_id='${group.attendanceId}' and receipt_status='ISSUED'`), "0");
  assert.equal(await observer.query(`select sum(l.amount)*100=0 and count(l.reverses_entry_id)=2
    from public.financial_ledger_entries l join public.financial_transactions t on t.id=l.transaction_id
    where t.attendance_id='${group.attendanceId}'`), "t");
  const replay = record(77);
  const [posted, repeated] = await pair("same-key", replay, replay, { ...single, balanceCents: 77 },
    { intentions: 1, sameActor: true });
  assert.ok(repeated.replayed && repeated.operationId === posted.operationId && repeated.receiptId === posted.receiptId);
  const changed = record(78);
  await pair("different-body", changed, { ...record(79), operationKey: changed.operationKey },
    { ...single, balanceCents: 78 }, { error: "IDEMPOTENCY_CONFLICT", sameActor: true });
  await pair("two-equal-offers", record(100), record(100), { ...two, balanceCents: 200 });
  const adjustment = op("ADJUST_BALANCE", { cashboxId: x.cash, amountCents: -10, date, reason });
  await pair("adjustment", record(51), adjustment, { ledger: 2, balanceCents: 41 });
  const checkpoint = await snapshot();
  assert.ok((await actorQuery(operator, execute(adjustment))).replayed);
  await a.query("begin");
  await a.query(`create function pg_temp.fail_receipt() returns trigger language plpgsql as $$
    begin raise exception 'TEST_RECEIPT'; end; $$`);
  await a.query("create trigger test_receipt before insert on public.financial_receipts for each row execute function pg_temp.fail_receipt()");
  await a.query(as(admin));
  await a.query(execute(record(500)), "TEST_RECEIPT");
  await a.query("rollback");
  assert.deepEqual(await snapshot(), checkpoint);
  results.push({ name: "receipt-rollback", intentions: 1, commands: 1, outcomes: ["TEST_RECEIPT"], ...delta(checkpoint, await snapshot()) });
  const zero = { balanceCents: 0, operations: 0, ledger: 0, revisions: 0, receipts: 0 };
  const payable = (kind, args) => `select public.execute_finance_payable('${c}',${json({ kind, requestId: uuid(), ...args })})`;
  const bill = await actorQuery(admin, payable("CREATE", {
    values: { name: "Eletricidade", categoryId: x.expense, dueDate: "2026-10-31", amountCents: 32000 },
  }));
  const pay = () => payable("PAY", { id: bill.id, revision: 1, paidDate: "2026-10-20" });
  const reopen = () => payable("REOPEN", { id: bill.id, revision: 2, reason });
  const copy = () => payable("COPY", { sourceMonth: "2026-10",
    items: [{ sourceId: bill.id, revision: 3, categoryId: x.expense, dueDate: "2026-11-30", amountCents: 32000 }] });
  await race("pay", pay(), pay(), zero, conflict);
  await race("reopen", reopen(), reopen(), zero, conflict);
  const [made, skipped] = await race("monthly-copy", copy(), copy(), zero);
  assert.equal(made.created, 1);
  assert.equal(skipped.skipped, 1);
  assert.equal((await actorQuery(admin, `select public.get_finance_payable('${c}','${bill.id}')`)).history.length, 3);

  const row = () => ({ rowNumber: 3, date, amountCents: 1234, document: "PIX", history: "PIX RECEBIDO", complement: uuid() });
  const hash = () => createHash("sha256").update(uuid()).digest("hex");
  const prepare = (rows, digest = hash()) => `select public.prepare_finance_bank_import('${c}','${unit}','${x.bank}','${digest}',
    'ficticio.xlsx',${json({ parserVersion: "SICOOB_XLSX_V1", reconciliation: "UNAVAILABLE", balances: [], rows })})`;
  const item = batch => observer.query(`select id from public.finance_bank_import_items where church_id='${c}' and batch_id='${batch.id}' order by row_number limit 1`);
  const decide = (itemId, action, payload) =>
    `select public.finance_bank_import_item('${c}','${unit}','${itemId}',1,'${uuid()}','${action}',${json(payload)})`;
  const post = itemId => decide(itemId, "POST", { command: record(1234, x.bank) });
  const smallFile = [3, 4, 5].map(rowNumber => ({ ...row(), rowNumber }));
  await race("manual-during-batch", prepare(smallFile), execute(record(31)),
    { ...single, balanceCents: 31 });
  const line = row(), file = prepare([line]);
  const [batch, same] = await race("same-file", file, file, zero);
  assert.equal(batch.id, same.id);
  const itemId = await item(batch), posting = post(itemId);
  const [postedItem] = await race("same-item", posting, post(itemId), { ...single, balanceCents: 1234 },
    { error: "BANK_IMPORT_CONFLICT" });
  const retry = await actorQuery(admin, posting);
  assert.ok(retry.replayed && postedItem.result.transactionIds[0] === retry.result.transactionIds[0]);
  const overlap = await actorQuery(admin, prepare([line, { ...row(), rowNumber: 4 }]));
  const duplicate = await item(overlap);
  await a.query("begin; " + as(operator));
  await a.query(post(duplicate), "BANK_IMPORT_DUPLICATE_REVIEW");
  await a.query("rollback");
  await actorQuery(operator, decide(duplicate, "DUPLICATE", { targetId: itemId, reason }));
  assert.equal(await observer.query(`select count(*) from public.finance_bank_import_links where church_id='${c}' and deleted_at is null`), "1");
  const identical = row();
  const identicalBatch = await actorQuery(admin, prepare([identical, { ...identical, rowNumber: 4 }]));
  const [left, right] = (await observer.query(`select string_agg(id::text,',' order by row_number)
    from public.finance_bank_import_items where church_id='${c}' and batch_id='${identicalBatch.id}'`)).split(",");
  const distinct = itemId => decide(itemId, "POST", { command: record(1234, x.bank), duplicateReason: "Duas ofertas fictícias distintas verificadas" });
  await race("equal-lines-confirmed", distinct(left), distinct(right), { ...two, balanceCents: 2468 });
  const disputed = await actorQuery(admin, prepare([row()]));
  const discard = `select public.manage_finance_bank_import('${c}','${unit}','${disputed.id}',null,null,'${uuid()}','DELETE_BATCH')`;
  await race("post-delete-batch", post(await item(disputed)), discard, { ...single, balanceCents: 1234 },
    { error: "BANK_IMPORT_DELETE_BLOCKED" });
  assert.equal(await observer.query(`select count(*) from public.finance_bank_import_items where batch_id='${disputed.id}' and status='POSTED' and deleted_at is null`), "1");

  console.log("Check snapshot");
  for (const size of [501, 1001]) {
    const memberId = uuid(), contributor = { kind: "MEMBER", memberId };
    await observer.query(`insert into public.members(id,church_id,congregation_id,full_name,member_code)
      values ('${memberId}','${c}','${unit}','Pessoa fictícia','FIN${size}')`);
    const first = await actorQuery(admin, execute({ ...record(51), contributor }));
    const last = await actorQuery(admin, execute({ ...record(93), contributor, date: "2026-11-30" }));
    const old = await snapshot();
    // Place the two correlated records on opposite sides of the former page boundary.
    // The extra fixture rows belong to the reader alone and are rolled back.
    await b.query("begin");
    await b.query(`insert into public.financial_transactions(church_id,congregation_id,member_id,category_id,transaction_type,amount,transaction_date,status)
      select '${c}','${unit}','${memberId}','${x.categoryId}','INCOME',0.01,date '2026-12-01','CONFIRMED' from generate_series(1,${size - 2})`);
    await b.query(as(operator));
    await a.query("begin; " + as(admin));
    await a.query(`select pg_advisory_xact_lock(310,${a.pid})`);
    const read = `with gate as materialized (select pg_advisory_xact_lock(310,${a.pid}), '${memberId}'::uuid member_id)
      select jsonb_build_array(count(*),sum((v->>'amountCents')::int),
        max((v->>'amountCents')::int) filter (where n=1),max((v->>'amountCents')::int) filter (where n=${size}))
      from gate cross join lateral jsonb_array_elements(
        public.get_member_finance_export('${c}',gate.member_id,'{}',false,false)->'items') with ordinality r(v,n)`;
    const exporting = b.query(read);
    const delay = await barrier(a, b);
    await a.query(execute(amend(first.transactionIds[0], 61, date, contributor)));
    await a.query(execute(amend(last.transactionIds[0], 83, "2026-11-30", contributor)));
    await a.query("commit");
    assert.deepEqual(JSON.parse(await exporting), [size, size + 142, 51, 93]);
    assert.deepEqual(JSON.parse(await b.query(read)), [size, size + 142, 61, 83]);
    await b.query("rollback");
    results.push({ name: "export-correction-" + size, intentions: 3, commands: 3, outcomes: ["SNAPSHOT", "OK", "OK"],
      blockedMs: delay, ...delta(old, await snapshot()) });
  }

  console.log("Check amount boundaries");
  await a.query("begin; " + as(admin));
  const max = 999999999999;
  const boundary = JSON.parse(await a.query(execute(record(max, y.target, y, elsewhere), other)));
  assert.equal(Number(await a.query(`select amount*100 from public.financial_receipts where id='${boundary.receiptId}'`)), max);
  await a.query(execute(record(max + 1, y.target, y, elsewhere), other), "INVALID_INPUT");
  await a.query("rollback");

  const filters = { unit, box: x.cash, start: "2027-01-01", end: "2027-01-31", direction: "ALL" };
  const preview = () => actorQuery(admin, `select public.preview_finance_accounting('${c}',${json(filters)},1)`);
  const generate = (view, repeat = false) => `select public.generate_finance_accounting('${c}',${json(filters)},'${view.fingerprint}',${repeat})`;
  const stale = await preview();
  for (const [entity, key, code] of [["CASHBOX", x.cash, "45"], ["CATEGORY", x.categoryId, "3580"], ["CATEGORY", x.expense, "009"]]) {
    await a.query("begin; " + as(admin));
    await a.query(`select public.set_finance_accounting_code('${c}','${entity}','${key}','${code}',null)`);
    await a.query("commit");
  }
  await a.query("begin; " + as(admin));
  await a.query(generate(stale), "CONFLICT");
  await a.query("rollback");
  const view = await preview();
  const [accounting] = await race("accounting-generate", generate(view), generate(view), zero, { error: "ACCOUNTING_REPEAT" });
  const intentional = await actorQuery(admin, generate(view, true));
  assert.ok(intentional.id === accounting.id && intentional.file === accounting.file);
  const confirm = `select 'true' from public.confirm_finance_accounting_import('${c}','${accounting.id}')`;
  await race("accounting-confirm", confirm, confirm, zero);
  assert.equal(await observer.query(`select count(*) from private.finance_accounting_batches where church_id='${c}' and confirmed_by='${admin}'`), "1");
}
try {
  await run();
  writeFileSync("tmp/phase3-results.json", JSON.stringify(results, null, 2) + "\n");
  console.log("Functional checks passed", results.length);
} finally {
  sessions.forEach(p => p.stdin.end("\\q\n"));
}
