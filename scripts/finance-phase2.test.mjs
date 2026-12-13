// Only executed with the disposable B or C fixture and the separate Vitest config.
// The server cookie adapter is replaced by the current local Auth session.
// PostgreSQL, RLS, Storage, HTTP handlers and the production build are real.
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { PDFDocument } from "pdf-lib";
import { chromium } from "playwright";
import { it, vi } from "vitest";
import { createClient as createLocalClient } from "@supabase/supabase-js";
import { listFinanceCatalogs } from "@/modules/finance/services/finance-catalog.service";
import { listFinanceReportCategories } from "@/modules/finance/services/finance-category-report.service";
import { getFinanceTransaction } from "@/modules/finance/services/finance-query.service";
import { listStatementRules } from "@/modules/finance/services/finance-statement.service";
import { createServerClient } from "@supabase/ssr";
import { z } from "zod";
import { assertLab, json, localSql as sql } from "./finance-phase2-local.mjs";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  discardFinanceDocument, finalizeFinanceDocument, getFinanceDocumentUrl, prepareFinanceDocument,
} from "@/modules/finance/services/finance-document.service";
import { createFinanceDigitalReceiptLink } from "@/modules/finance/services/finance-digital-receipt.service";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => current }));

const env = process.env;
assertLab(env);
const f = json(env.E2E_FINANCE_FIXTURE);
const base = env.E2E_BASE_URL;
const api = env.NEXT_PUBLIC_SUPABASE_URL;
const bucket = "financial-documents";
const uuid = value => z.uuid().parse(value);
const church = uuid(f.churchId), unit = uuid(f.unitId), hq = uuid(f.headquartersId);
const localAdmin = createAdminClient();
const pathFor = role => `tmp/finance-${role}-session.json`;
let current;

function check(condition, code) {
  if (!condition) throw new Error("LAB_" + code);
}

async function as(role) {
  const state = json(pathFor(role));
  current = createServerClient(api, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: { getAll: () => state.cookies, setAll: () => { throw new Error("LAB_RELOGIN"); } },
  });
  const identity = await current.auth.getUser();
  check(identity.data.user?.id === f.sessions[role], "LOGIN");
  const result = await current.rpc("list_finance_units", { p_church_id: church });
  check(!result.error, "UNITS");
  const selected = result.data.find(row => row.id === unit);
  return { auth: { profile: { id: f.sessions[role] }, church: { id: church, logoUrl: null } }, churchId: church, congregationId: unit,
    capabilities: selected?.capabilities ?? {}, units: result.data };
}

async function denied(fn, codes) {
  try { await fn(); } catch (error) {
    check(codes.includes(error.message) || codes.includes(error.name), "DENIAL_CODE");
    return;
  }
  throw new Error("LAB_MISSING_DENIAL");
}

const item = { categoryId: f.offeringId, departmentId: f.departmentId, amountCents: 101 };
const entry = {
  direction: "INCOME", date: "2026-11-05", cashboxId: f.boxes[unit].cash, paymentMethodId: f.cashMethod,
  contributor: { kind: "UNREGISTERED", name: "Teste privado fase dois" },
};
const record = () => ({ ...entry, kind: "RECORD", mode: "SINGLE", issueReceipt: true, items: [item] });
async function command(input, refuse = false) {
  const result = await current.rpc("execute_finance_command", {
    p_church_id: church, p_payload: { congregationId: unit, operationKey: randomUUID(), ...input },
  });
  if (refuse) check(!result.data && result.error?.code === "42501", "COMMAND_DENIAL");
  else check(!result.error && result.data?.operationId, "COMMAND_" + input.kind);
  return result.data;
}
const cancel = (id, expectedRevision) => ({
  kind: "CANCEL_TRANSACTION", id, expectedRevision, reason: "Encerrar teste privado",
});
const balance = () => sql(`select current_balance from public.financial_cashboxes
  where church_id='${church}' and id='${uuid(f.boxes[unit].cash)}'`);

it("documents / signed upload, concurrent discard, binding and real expiration", async () => {
  const context = await as("treasurer");
  const storage = current.storage.from(bucket);
  const limits = await localAdmin.storage.getBucket(bucket);
  check(limits.data?.public === false && Number(limits.data.file_size_limit) === 10485760 &&
    limits.data.allowed_mime_types.slice().sort().join() === "application/pdf,image/jpeg,image/png", "BUCKET");
  const pdf = await PDFDocument.create();
  pdf.addPage();
  const bytes = await pdf.save();
  const file = { name: "teste.pdf", type: "application/pdf", size: bytes.length };
  for (const change of [{ name: "teste.png" }, { type: "text/plain" }, { size: 10485761 }, { size: 0 }]) {
    await denied(() => prepareFinanceDocument(context, { ...file, ...change }), ["ZodError", "INVALID_INPUT"]);
  }
  async function pending(content) {
    const upload = await prepareFinanceDocument(context, file);
    const put = await storage.uploadToSignedUrl(upload.path, upload.token, content, { contentType: file.type });
    check(!put.error, "SIGNED_UPLOAD");
    return uuid(upload.uploadId);
  }
  const gone = id => sql(`select count(*) from storage.objects where bucket_id='financial-documents'
    and name like '${church}/${unit}/${uuid(id)}/%'`) === "0";
  for (const invalid of [bytes.slice(0, -1), new Uint8Array(bytes.length)]) {
    const id = await pending(invalid);
    await denied(() => finalizeFinanceDocument(context, id), ["INVALID_INPUT"]);
    await discardFinanceDocument(context, id);
    check(gone(id), "INVALID_CLEANUP");
  }
  const temp = await pending(bytes);
  const results = await Promise.allSettled([finalizeFinanceDocument(context, temp), discardFinanceDocument(context, temp)]);
  check(results[1].status === "fulfilled" && gone(temp), "DISCARD_RACE");
  await denied(() => finalizeFinanceDocument(context, temp), ["CONFLICT", "FORBIDDEN"]);
  // Control the ordering, with the actual Storage and database operations.
  // The first cleanup finishes while the finalizer still holds the pending bytes.
  const late = await pending(bytes);
  const from = vi.spyOn(current.storage, "from").mockReturnValueOnce(storage);
  const download = storage.download.bind(storage);
  const pause = vi.spyOn(storage, "download").mockImplementationOnce(async path => {
    const result = await download(path);
    check(result.data && !result.error, "PENDING_DOWNLOAD");
    await discardFinanceDocument(context, late);
    return result;
  });
  try {
    await denied(() => finalizeFinanceDocument(context, late), ["CONFLICT"]);
    check(pause.mock.calls.length === 1, "CONTROLLED_ORDER");
    check(gone(late), "LATE_COPY");
  } finally {
    pause.mockRestore();
    from.mockRestore();
    if (!gone(late)) await discardFinanceDocument(context, late);
  }
  const id = await pending(bytes);
  const first = await finalizeFinanceDocument(context, id);
  const repeat = await finalizeFinanceDocument(context, id);
  check(first.documentId === id && repeat.documentId === id, "REPEAT");
  const initial = balance();
  const result = await command({ ...record(), documentIds: [id] });
  try {
    const document = await current.from("financial_documents").select("id,storage_path")
      .eq("church_id", church).eq("congregation_id", unit).eq("upload_id", id).is("deleted_at", null).single();
    check(!!document.data, "DOCUMENT");
    await denied(() => discardFinanceDocument(context, id), ["CONFLICT"]);
    check((await finalizeFinanceDocument(context, id)).documentId === id, "LINKED_RETRY");
    const object = document.data.storage_path;
    const location = `${api}/storage/v1/object/public/${bucket}/${object}`;
    const publicRead = await fetch(location, { redirect: "error" });
    check(!publicRead.ok && !publicRead.headers.get("content-type")?.includes("pdf"), "PRIVATE");
    const { url } = await getFinanceDocumentUrl(context, document.data.id);
    check(new URL(url).origin === api, "LOCAL_URL");
    const read = await fetch(url, { redirect: "error" });
    check(read.ok && Buffer.from(await read.arrayBuffer()).equals(Buffer.from(bytes)), "VERIFIED_BYTES");
    const author = uuid(f.sessions.treasurer);
    check(sql(`update public.profiles set status='BLOCKED' where id='${author}'
      and status='ACTIVE' and deleted_at is null returning 1`) === "1", "INITIAL_PROFILE");
    try {
      await denied(() => getFinanceDocumentUrl(context, document.data.id), ["FORBIDDEN"]);
      // A URL already issued by Storage is a bearer capability until its expiry.
      const existing = await fetch(url, { redirect: "error" });
      check(existing.ok && Buffer.from(await existing.arrayBuffer()).equals(Buffer.from(bytes)), "SIGNED_WINDOW");
    } finally {
      sql(`update public.profiles set status='ACTIVE' where id='${author}' and status='BLOCKED'`);
    }
    await as("secretary");
    const other = await current.storage.from(bucket).download(object);
    check(other.error && !other.data, "PRIVATE_SCOPE");
    await delay(62500);
    const expired = await fetch(url, { redirect: "error" });
    check([400, 401, 403].includes(expired.status) && !expired.headers.get("content-type")?.includes("pdf"), "TTL");
  } finally {
    await as("treasurer");
    await command(cancel(result.transactionIds[0], 1));
    check(balance() === initial, "BALANCE");
  }
});

it("receipts / HTML and PDF lifecycle, viewer rights and history", async () => {
  const ctx = await as("admin");
  const initial = balance();
  const first = await command(record());
  const id = uuid(first.transactionIds[0]);
  const receipt = uuid(first.receiptId);
  let revision = 1;
  const link = async r => (await createFinanceDigitalReceiptLink(ctx, r)).url;
  async function verify(url, status) {
    check(new URL(url).origin === base, "LOCAL_URL");
    for (const suffix of ["", "/pdf"]) {
      const response = await fetch(url + suffix, { redirect: "error" });
      check(response.status === status && response.headers.get("cache-control")?.includes("no-store") &&
        response.headers.get("referrer-policy") === "no-referrer", "RECEIPT_HTTP_" + response.status);
      const bytes = Buffer.from(await response.arrayBuffer());
      const pdf = bytes.subarray(0, 5).toString() === "%PDF-";
      const name = bytes.includes(entry.contributor.name);
      if (status === 200) check(suffix ? pdf : name, "CONTENT");
      else check(!pdf && !name && !response.headers.has("content-disposition"), "RECEIPT_DENIAL");
    }
  }
  try {
    const viewer = await as("observer");
    await denied(() => createFinanceDigitalReceiptLink(viewer, receipt), ["RECEIPT_UNAVAILABLE", "FORBIDDEN"]);
    check(sql(`select count(*) from public.financial_receipt_links where church_id='${church}' and receipt_id='${receipt}'`) === "0", "VIEWER_LINK");
    await as("admin");
    const expired = await link(receipt);
    await verify(expired, 200);
    sql(`update public.financial_receipt_links set created_at=now()-interval '31 days',
      expires_at=now()-interval '1 day' where church_id='${church}' and receipt_id='${receipt}'`);
    await verify(expired, 404);
    const revoked = await link(receipt);
    sql(`update public.financial_receipt_links set revoked_at=now()
      where church_id='${church}' and receipt_id='${receipt}' and expires_at>now()`);
    await verify(revoked, 404);
    const old = await link(receipt);
    const changed = await command({ kind: "CORRECT_TRANSACTION", id, expectedRevision: 1,
      reason: "Revisar teste privado", replacement: { ...entry, item: { ...item, amountCents: 102 } } });
    revision = 2;
    await verify(old, 404);
    const next = await link(uuid(changed.receiptId));
    await verify(next, 200);
    await command(cancel(id, revision));
    revision = 0;
    await verify(next, 404);
    const trail = sql(`select count(*),count(distinct revision),count(*) filter(where
      (revision=2 and reason='Revisar teste privado') or (revision=3 and reason='Encerrar teste privado'))
      from public.financial_transaction_revisions where transaction_id='${id}'
      and church_id='${church}' and created_by='${uuid(f.sessions.admin)}' and deleted_at is null;
      select count(*) from public.financial_operations where church_id='${church}'
      and created_by='${uuid(f.sessions.admin)}' and result->>'operationId'=id::text
      and (result->'transactionIds') ? '${id}';`);
    check(trail === "3|3|2\n3", "HISTORY");
  } finally {
    if (revision) {
      await as("admin");
      await command(cancel(id, revision));
    }
    check(balance() === initial, "BALANCE");
  }
});

const members = json(env.E2E_MEMBER_REPORT_FIXTURE);

async function request(statePath, route, data, churchId) {
  const cookies = statePath ? json(statePath).cookies.map(c => c.name + "=" + c.value) : [];
  if (churchId) cookies.push("eclesias_church_id=" + uuid(churchId));
  const response = await fetch(base + route, {
    method: "POST", headers: { "Content-Type": "application/json", cookie: cookies.join("; "), origin: base },
    body: JSON.stringify(data), redirect: "manual",
  });
  const body = Buffer.from(await response.arrayBuffer());
  const file = body.subarray(0, 5).toString() === "%PDF-" || body.subarray(0, 2).toString() === "PK";
  if (response.status === 200) {
    check(file && response.headers.get("cache-control")?.includes("no-store"), "FILE_RESPONSE");
  } else {
    check(!file && !response.headers.has("content-disposition") && !body.includes(entry.contributor.name) &&
      !body.includes("Oferta de culto") && !body.includes("ARQUIVADO_TESTE") &&
      !body.includes("Ana de Teste") && !body.includes(unit) && !body.includes(hq), "FILE_DENIAL");
  }
  return response.status;
}
const memberReport = (path, i, format = "xlsx") => request(path, "/api/members/finance/reports", {
  memberId: members.members[i], filters: {}, format,
});
const report = (path, id, tenant, options) => request(path, "/api/finance/reports/pdf", {
  congregationId: id, ...(options ?? { type: "ANALYTIC", month: "2026-11" }),
}, tenant);

it("members / export, archive, tenant and audit", async () => {
  const full = members.sessions.full;
  const actor = members.users.find(u => u.name === "full");
  const logs = () => Number(sql(`select count(*) from public.audit_logs where church_id='${uuid(members.churches[0])}'
    and actor_profile_id='${uuid(actor.id)}' and action='EXPORT_MEMBER_FINANCE'`));
  const start = logs();
  check(await memberReport(full, 0, "pdf") === 200, "ACTIVE_MEMBER");
  check(await memberReport(full, 32) === 200, "ARCHIVED_MEMBER");
  check(await memberReport(full, 33) === 404, "OTHER_MEMBER");
  check(await memberReport(members.sessions.viewer, 0) === 403, "VIEW_MEMBER");
  for (const key of ["members.restore", "members.export"]) {
    const override = uuid(sql(`select o.id from public.user_permission_overrides o
      join public.permissions p on p.id=o.permission_id where o.access_id='${uuid(actor.access)}'
      and o.effect='ALLOW' and o.deleted_at is null and p.key='${key}'`));
    sql(`update public.user_permission_overrides set effect='DENY' where id='${override}'`);
    try {
      if (key === "members.restore") {
        check(await memberReport(full, 32) === 404, "RESTORE_DENIAL");
        check(await memberReport(full, 0) === 200, "RESTORE_ACTIVE");
      } else check(await memberReport(full, 0) === 403, "EXPORT_DENIAL");
    } finally {
      sql(`update public.user_permission_overrides set effect='ALLOW' where id='${override}'`);
    }
  }
  check(logs() - start === 3, "AUDIT_COUNT");
});

const listPath = id => `/financeiro/lancamentos?unidade=${id}&mes=2026-11`;
const snapshot = () => sql(`select
  (select count(*) from public.financial_operations where church_id='${church}'),
  (select count(*) from public.financial_ledger_entries where church_id='${church}'),
  (select count(*) from public.financial_receipts where church_id='${church}'),
  (select count(*) from public.financial_receipt_links where church_id='${church}'),
  (select sum(current_balance) from public.financial_cashboxes where church_id='${church}')`);
async function browse(path, inspect) {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ baseURL: base, storageState: path, serviceWorkers: "block",
      timezoneId: "America/Sao_Paulo", locale: "pt-BR", viewport: { width: 1440, height: 900 } });
    await context.route("**/*", route => [base, api].includes(new URL(route.request().url()).origin)
      ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(9000);
    await inspect(page, context);
  } finally {
    await browser.close();
  }
}
const visibleList = page => page.locator("main tbody").getByText("Oferta de culto", { exact: true }).first().waitFor();
const createButton = page => page.getByRole("button", { name: "Nova entrada", exact: true });

it("access / anonymous and idle sessions", async () => {
  for (const path of [undefined, "tmp/phase2-idle.json"]) {
    const expected = path ? 401 : 303;
    check(await report(path, unit) === expected, path ? "EXPIRED_FINANCE" : "ANON_FINANCE");
    check(await memberReport(path, 0) === expected, path ? "EXPIRED_MEMBER" : "ANON_MEMBER");
    await browse(path, async page => {
      await page.goto(listPath(unit));
      await page.waitForURL("**/login**");
      check(!((await page.content()).includes("Oferta de culto")), "LOGIN_CONTENT");
    });
  }
});

it("access / roles, RLS, catalogs, reports and accountant headquarters", async () => {
  const start = snapshot();
  const ranking = { type: "RANKING", startMonth: "2026-11", endMonth: "2026-11",
    includePrebend: false, includeTransfer: false, includeInactive: false };
  for (const [role, count, write, home, headquarters] of [
    ["admin", 38, true, 200, 200], ["treasurer", 1, true, 200, 403],
    ["secretary", 1, false, 403, 200], ["observer", 1, false, 200, 403],
    ["operator", 38, true, 200, 200], ["mixed", 0, false, 403, 403],
    ["accountant", 1, false, 200, 403],
  ]) {
    const auth = await as(role);
    const tag = role.toUpperCase();
    check(auth.units.length === count && !!auth.capabilities.create === write, "UNITS_" + tag);
    check(await report(pathFor(role), unit) === home, "REPORT_" + tag);
    check(await report(pathFor(role), hq) === headquarters, "HQ_" + tag);
    const boxes = await current.from("financial_cashboxes").select("id,congregation_id")
      .eq("church_id", church).is("deleted_at", null);
    check(!boxes.error && boxes.data.every(box => auth.units.some(row => row.id === box.congregation_id)) &&
      (boxes.data.length > 0) === (count > 0), "BOXES_" + tag);
    if (home === 200) {
      const { data, error } = await current.rpc("get_finance_entry_catalogs", { p_church_id: church, p_unit: unit });
      check(!error && data.cashboxes.length > 0 && data.cashboxes.every(b =>
        boxes.data.some(box => box.id === b.id && box.congregation_id === unit)) &&
        !JSON.stringify(data).includes(f.boxes[hq].cash), "CATALOG_" + tag);
    }
    if (role === "observer") {
      const tx = uuid(sql(`select id from public.financial_transactions where church_id='${church}' and
        congregation_id='${unit}' and status='CONFIRMED' and deleted_at is null limit 1`));
      await command(record(), true);
      await command(cancel(tx, 1), true);
      await command({ kind: "CORRECT_TRANSACTION", id: tx, expectedRevision: 1,
        reason: "Recusar correção", replacement: { ...entry, item } }, true);
      const config = await current.rpc("save_finance_catalog", { p_church_id: church,
        p_payload: { congregationId: unit, entity: "PAYMENT_METHOD", kind: "CASH", name: "Teste bloqueado" } });
      check(config.error?.code === "42501" && !config.data, "VIEWER_SETTINGS");
    }
    if (role === "accountant") {
      check(await report(pathFor(role), unit, undefined, ranking) === 200, "RANKING_PDF");
      const rows = await current.rpc("get_finance_ranking_report", { p_church_id: church, p_options: ranking });
      check(rows.data?.units?.length === 1 && rows.data.units[0].id === unit, "RANKING");
      const daily = await current.rpc("get_finance_daily_cash_flow", { p_church_id: church, p_filters: { date: "2026-11-05" } });
      const bills = await current.rpc("query_finance_payables", { p_church_id: church, p_options: { month: "2026-11" } });
      for (const r of [daily, bills]) check(!r.data && r.error?.code === "42501", "HQ_REQUIRED");
      for (const id of [unit, hq]) {
        const r = await current.rpc("finance_accounting_page", { p_church: church, p_summary: true,
          p_filters: { unit: id, box: f.boxes[id].cash, start: "2026-11-01", end: "2026-11-30", direction: "ALL" } });
        check(id === unit ? !r.error && r.data.rows.length > 0 : !r.data && !!r.error, "ACCOUNTING_" + (id === unit ? "UNIT" : "HQ"));
      }
    }
    await browse(pathFor(role), async page => {
      await page.goto(listPath(role === "secretary" ? hq : unit));
      if (count === 0) {
        await page.waitForURL(url => !url.pathname.startsWith("/financeiro"));
        check(!(await page.content()).includes("Oferta de culto"), "MIXED_CONTENT");
        return;
      }
      await visibleList(page);
      check(await createButton(page).isVisible() === (role === "secretary" || write), "BUTTON_" + tag);
      if (headquarters === 403) check(!(await page.content()).includes(f.boxes[hq].cash), "OTHER_BOX_" + tag);
      if (role === "observer") {
        await page.goto(listPath(unit) + "&search=Pessoa%20de%20teste%201");
        await page.getByRole("button", { name: "Detalhes Oferta de culto Pessoa de teste 1", exact: true }).click();
        await page.getByRole("dialog", { name: "Detalhes do lançamento" }).waitFor();
        check(!await page.getByRole("button", { name: "Comprovante digital", exact: true }).count() &&
          !await page.getByRole("button", { name: "Opções do lançamento" }).count(), "READ_ONLY");
      }
    });
  }
  check(start === snapshot(), "NO_WRITE");
});

it("access / revoke assignment with a valid open form, block profile and revoke membership", async () => {
  const path = pathFor("operator");
  const profile = uuid(f.sessions.operator);
  const assignment = uuid(sql(`select op.id from public.financial_operational_assignments op
    join public.user_church_access a on a.church_id=op.church_id and op.access_id=a.id
    where a.church_id='${church}' and a.profile_id='${profile}' and op.deleted_at is null`));
  const start = snapshot();
  await browse(path, async page => {
    await page.goto(listPath(unit));
    await createButton(page).click();
    const form = page.getByRole("dialog");
    await form.getByLabel("Data", { exact: true }).fill("2026-11-05");
    await form.getByRole("combobox", { name: "Caixa ou conta", exact: true }).selectOption(f.boxes[unit].cash);
    await form.getByRole("combobox", { name: /Identificação/ }).selectOption("UNREGISTERED");
    await form.getByLabel("Nome da pessoa", { exact: true }).fill("Entrada bloqueada");
    await form.getByRole("combobox", { name: "Categoria", exact: true }).selectOption(f.offeringId);
    await form.getByLabel("Valor (R$)", { exact: true }).fill("2,10");
    await form.getByText("Documento, descrição, observações e anexos", { exact: true }).click();
    const upload = form.locator("input[type=file]");
    const attachment = { name: "anexo-local.pdf", mimeType: "application/pdf" };
    await upload.setInputFiles({ ...attachment, buffer: Buffer.from("ficticio") });
    const discard = form.getByRole("button", { name: "Descartar anexo" });
    await discard.click();
    await discard.waitFor({ state: "detached" });
    await form.locator("input[type=file]:enabled").waitFor();
    const pdf = await PDFDocument.create();
    pdf.addPage();
    await upload.setInputFiles({ ...attachment, buffer: Buffer.from(await pdf.save()) });
    const filename = form.getByText(attachment.name, { exact: true });
    await filename.waitFor();
    await form.getByRole("button", { name: "Remover", exact: true }).click();
    await filename.waitFor({ state: "detached" });
    sql(`update public.financial_operational_assignments set deleted_at=now()
      where church_id='${church}' and id='${assignment}'`);
    try {
      const submitted = page.waitForResponse(r => r.request().method() === "POST" && r.url().includes("/financeiro/lancamentos"));
      await form.getByRole("button", { name: "Salvar", exact: true }).click();
      const response = await submitted;
      check((await response.text()).includes("FORBIDDEN"), "ACTION_DENIED");
      check(!(await as("operator")).capabilities.create, "ASSIGNMENT");
      await command(record(), true);
      await page.reload();
      await visibleList(page);
      check(!await createButton(page).count(), "CREATE_AFTER_REVOKE");
    } finally {
      sql(`update public.financial_operational_assignments set deleted_at=null where church_id='${church}' and id='${assignment}'`);
    }
    for (const [table, where, status] of [
      ["profiles", `id='${profile}'`, "BLOCKED"],
      ["user_church_access", `profile_id='${profile}' and church_id='${church}' and deleted_at is null`, "INACTIVE"],
    ]) {
      await page.goto(listPath(unit));
      await visibleList(page);
      check(sql(`select count(*) from public.${table} where ${where} and status='ACTIVE'`) === "1", "START_ACTIVE");
      sql(`update public.${table} set status='${status}' where ${where}`);
      try {
        check(await report(path, unit) === 403, "BLOCK_PDF_" + status);
        check((await as("operator")).units.length === 0, "BLOCK_UNITS_" + status);
        await command(record(), true);
        if (base === "http://127.0.0.1:3268") {
          await page.evaluate(() => window.dispatchEvent(new Event("focus")));
        } else await page.goto("/financeiro/relatorios");
        await page.waitForURL(url => !url.pathname.startsWith("/financeiro"));
        if (base === "http://127.0.0.1:3268") {
          const destination = new URL(page.url()).pathname;
          const tag = ["/login", "/acesso-indisponivel", "/acesso-negado", "/aguardando-liberacao", "/onboarding"].includes(destination)
            ? destination.slice(1).replaceAll("-", "_").toUpperCase() : "OTHER";
          for (let i = 0; i < 30; i++) {
            if (await page.evaluate(() => document.readyState === "complete" &&
              !document.documentElement.outerHTML.includes("Oferta de culto")).catch(() => false)) break;
            await delay(100);
          }
          const surface = await page.evaluate(() => [
            document.body.innerText.includes("Oferta de culto"),
            Array.from(document.querySelectorAll("main")).some(m => m.textContent.includes("Oferta de culto")),
            document.documentElement.outerHTML.includes("Oferta de culto"),
          ]);
          check(!surface[0], "REVOKE_VISIBLE");
          check(!surface[1], "REVOKE_HIDDEN");
          check(!surface[2], "REVOKE_HTML_" + tag);
        }
        check(!(await page.content()).includes("Oferta de culto"), "REVOKE_PAGE");
      } finally {
        sql(`update public.${table} set status='ACTIVE' where ${where}`);
      }
    }
  });
  check(start === snapshot(), "REVOKE_NO_WRITE");
});

it("access / two churches in one session, switch back without shared filters or receipt", async () => {
  const actor = uuid(f.sessions.operator), accessId = randomUUID();
  const [other, otherUnit] = sql(`select c.id,u.id from public.churches c join public.congregations u
    on u.church_id=c.id and u.is_headquarters where c.name='Finance Field B'
    and u.name='Unit other field' and c.id<>'${church}'`).split("|").map(uuid);
  const receipt = uuid(sql(`select id from public.financial_receipts where church_id='${church}'
    and congregation_id='${unit}' and receipt_status='ISSUED' and deleted_at is null and snapshot is not null limit 1`));
  await as("admin");
  const hidden = await current.rpc("list_finance_units", { p_church_id: other });
  check(hidden.data?.length === 0 && await report(pathFor("admin"), otherUnit) === 403, "FOREIGN_ADMIN");
  const start = snapshot();
  sql(`insert into public.user_church_access(id,profile_id,church_id,role,access_scope,status)
    values('${accessId}','${actor}','${other}','ADMIN','CHURCH','ACTIVE')`);
  try {
    const operator = await as("operator");
    const foreign = await current.rpc("list_finance_units", { p_church_id: other });
    check(operator.units.length === 38 && foreign.data?.length === 1 && foreign.data[0].id === otherUnit, "SWITCH_UNITS");
    await browse(pathFor("operator"), async (page, context) => {
      await context.addCookies([{ name: "eclesias_church_id", value: church, url: base }]);
      const switchTo = async (name, target) => {
        await page.goto("/perfil");
        await page.getByLabel("Menu do perfil", { exact: true }).filter({ visible: true }).click();
        await page.getByRole("button", { name, exact: false }).click();
        await page.waitForURL(url => url.pathname === "/");
        check((await context.cookies()).some(c => c.name === "eclesias_church_id" && c.value === target), "SWITCH_COOKIE");
      };
      await page.goto(listPath(unit) + "&search=Pessoa%20de%20teste%201");
      await visibleList(page);
      await switchTo("Finance Field B", other);
      await page.goto(listPath(otherUnit));
      await page.getByRole("heading", { name: "Lançamentos", exact: true }).first().waitFor();
      const content = await page.content();
      for (const secret of ["Pessoa de teste 1", "Oferta de culto", f.offeringId, f.boxes[unit].cash]) {
        check(!content.includes(secret), "CHURCH_CONTENT");
      }
      check(await report(pathFor("operator"), unit, other) === 403, "CROSS_REPORT");
      const oldReceipt = await context.request.get(`/financeiro/comprovantes/${receipt}?unidade=${otherUnit}`);
      const body = await oldReceipt.text();
      check(!body.includes("Oferta de culto") && !body.includes("Pessoa de teste") && !body.includes("Teste individual"), "OLD_RECEIPT");
      await switchTo("Finance Field A", church);
      await page.goto(listPath(unit));
      await visibleList(page);
      check(await report(pathFor("operator"), unit, church) === 200, "RETURN_REPORT");
    });
  } finally {
    sql(`delete from public.user_church_access where church_id='${other}' and id='${accessId}' and profile_id='${actor}'`);
  }
  check(snapshot() === start, "SWITCH_NO_WRITE");
});

// A separate synthetic church keeps these boundary cases outside the reference dataset.
if (assertLab(env) === "supabase_db_eclesiaf3") it("limits / real API cap, history, ties and legacy rules", async () => {
  const email = `finance-${randomUUID()}@example.invalid`, password = randomUUID() + "Aa1!";
  const created = await localAdmin.auth.admin.createUser({ email, password, email_confirm: true });
  check(!created.error, "CREATE_LOCAL");
  const actor = uuid(created.data.user.id), c = randomUUID(), u = randomUUID();
  const tx = randomUUID(), category = randomUUID(), past = randomUUID();
  sql(`begin;
    insert into public.profiles(id,full_name,status) values ('${actor}','Finance test','ACTIVE')
      on conflict(id) do update set status='ACTIVE';
    insert into auth.users(id,email) values ('${past}','finance-${past}@example.invalid');
    insert into public.profiles(id,full_name,status) values ('${past}','Autor antigo','INACTIVE')
      on conflict(id) do update set status='INACTIVE',full_name=excluded.full_name;
    insert into public.churches(id,name) values ('${c}','Fase 4 ${c}');
    insert into public.congregations(id,church_id,name,is_headquarters) values ('${u}','${c}','Sede',true);
    insert into public.user_church_access(profile_id,church_id,role,access_scope,status)
      values ('${actor}','${c}','ADMIN','CHURCH','ACTIVE'), ('${past}','${c}','ADMIN','CHURCH','INACTIVE');
    insert into public.financial_categories(id,church_id,name,category_type)
      select case when n=1 then '${category}'::uuid else gen_random_uuid() end, '${c}','Oferta '||n,'INCOME'
      from generate_series(1,1001) n;
    insert into public.financial_transactions(id,church_id,congregation_id,category_id,transaction_type,
      amount,transaction_date,status,revision,created_by) values
      ('${tx}','${c}','${u}','${category}','INCOME',1,'2026-10-01','DRAFT',1001,'${past}');
    insert into public.financial_transaction_revisions(church_id,congregation_id,transaction_id,revision,
      reason,new_values,created_by,created_at)
      select '${c}','${u}','${tx}',n,'Fictício','{"amount":1}',case when n=1 then '${past}'::uuid else '${actor}'::uuid end,now()
      from generate_series(1,1001) n;
    commit;`);
  current = createLocalClient(api, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const login = await current.auth.signInWithPassword({ email, password });
  check(login.data.user?.id === actor, "SIGNIN");
  const units = await current.rpc("list_finance_units", { p_church_id: c });
  const capabilities = units.data?.find(row => row.id === u)?.capabilities;
  check(capabilities?.view, "ACCESS");
  const ctx = { churchId: c, congregationId: u, capabilities };
  const raw = await current.from("financial_categories").select("id", { count: "exact" }).eq("church_id", c).is("deleted_at", null);
  check(raw.count === 1001 && raw.data?.length === 1000, "API_CAP");
  const categories = await listFinanceReportCategories(ctx);
  check(categories.length === 1001 && new Set(categories.map(r => r.id)).size === 1001, "CATEGORIES");
  check((await listFinanceCatalogs(ctx)).categories.length === 1001, "CATALOG");
  const detail = await getFinanceTransaction(ctx, tx);
  check(detail.history.length === 1001 && detail.history.every((r, i) => r.revision === 1001 - i), "REVISIONS");
  check(detail.history.at(-1).actorName === "Autor antigo" && detail.history.at(-1).afterAmountCents === 100, "CREATION");
  let previous = 0;
  for (const count of [99, 100, 101]) {
    sql(`insert into public.report_delivery_rule_sets(church_id,congregation_id,effective_month,revision,items)
      select '${c}','${u}','2026-10-01',n,
        '[{"role":"GROSS_PREBEND","destination":"LOCAL_PASTOR","calculation":"ELIGIBLE_INCOME_PERCENT","name":"Regra antiga","percentage":"15"}]'
      from generate_series(${previous + 1},${count}) n;`);
    const rules = await listStatementRules(ctx);
    check(rules.length === count && rules[0].revision === count && rules.at(-1).revision === 1, "RULES");
    previous = count;
  }
});
