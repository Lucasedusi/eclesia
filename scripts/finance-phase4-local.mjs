// Run via finance-local.mjs in the disposable local archive. No user data in the output.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
import ExcelJS from "exceljs";
import { assertLab, json, localSql } from "./finance-phase2-local.mjs";

const families = ["get_my_access_context", "list_finance_units", "get_finance_entry_catalogs",
  "list_finance_transactions", "financial_transfers", "financial_categories",
  "query_finance_payables", "get_finance_bank_import", "report_delivery_rule_sets"];
function snapshot(container) {
  const counters = families.map(name => `'${name}', coalesce(sum(calls) filter(where strpos(query,'${name}')>0),0)`);
  const query = `select json_build_object('epoch',(select stats_reset::text || '/' || dealloc from extensions.pg_stat_statements_info),
    'statements',sum(calls),${counters.join(",")}) from extensions.pg_stat_statements
    where dbid=(select oid from pg_database where datname=current_database())
      and userid='authenticated'::regrole and toplevel and query ilike 'with pgrst%'`;
  return JSON.parse(execFileSync("docker", ["--context", "colima-eclesia", "exec", "-i", container,
    "psql", "-XqAt", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres"],
  { input: query + ";", encoding: "utf8", stdio: "pipe" }));
}
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function measureFinance(env) {
  const container = assertLab(env);
  assert.equal(container, "supabase_db_eclesiaf3");
  const f = json(env.E2E_FINANCE_FIXTURE);
  const baseURL = env.E2E_BASE_URL;
  const browser = await chromium.launch();
  const samples = [];
  const store = () => writeFileSync("tmp/phase4-measurements.json",
    JSON.stringify({ chromium: browser.version(), samples }, null, 2) + "\n");
  let phase = "startup";
  try {
    const context = await browser.newContext({ baseURL, storageState: env.E2E_STORAGE_STATE,
      viewport: { width: 1440, height: 900 }, serviceWorkers: "block", locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
    // Count commits only. Do not inspect component state or serialize the tree.
    await context.addInitScript(() => {
      let renderer = 0;
      window.phase4Commits = 0;
      window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
        supportsFiber: true, inject: () => ++renderer, onCommitFiberUnmount() {},
        onCommitFiberRoot() { window.phase4Commits++; },
      };
    });
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    const cdp = await context.newCDPSession(page);
    await cdp.send("Performance.enable");
    await cdp.send("Network.enable");
    const metrics = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(v => [v.name, v.value]));
    let recording, inflight = 0, lastEvent = 0;
    const end = () => { inflight--; lastEvent = performance.now(); };
    page.on("request", request => {
      inflight++;
      if (!recording) return;
      const headers = request.headers();
      recording.http++;
      if (headers["next-action"]) recording.actions++;
      if (headers.rsc && !headers["next-router-prefetch"]) recording.rsc++;
      if (headers["next-router-prefetch"]) recording.prefetch++;
    });
    page.on("requestfinished", async request => {
      const target = recording;
      try {
        if (target) target.bodyBytes += (await request.sizes()).responseBodySize;
      } catch { if (target) target.missingSizes++; }
      finally { end(); }
    });
    page.on("requestfailed", end);
    cdp.on("Network.loadingFinished", event => {
      if (recording) recording.encodedBytes += event.encodedDataLength;
    });
    async function settle() {
      const deadline = performance.now() + 7000;
      do {
        await delay(80);
        if (!inflight && performance.now() - lastEvent > 240) return;
      } while (performance.now() < deadline);
      throw new Error("NetworkBusy");
    }
    async function sample(name, operation) {
      phase = name;
      await settle();
      const before = snapshot(container), render = await metrics();
      const commits = await page.evaluate(() => window.phase4Commits || 0);
      const reload = ["initial", "warm", "slow"].includes(name);
      const row = { name, bodyBytes: 0, missingSizes: 0, http: 0, actions: 0, rsc: 0, prefetch: 0, encodedBytes: 0 };
      recording = row;
      const start = performance.now();
      await operation(row);
      row.ms = Math.round(performance.now() - start);
      await settle();
      recording = null;
      const after = snapshot(container), end = await metrics();
      assert.ok(before.epoch === after.epoch && after.statements >= before.statements);
      row.sql = Object.fromEntries(["statements", ...families].map(key => [key, after[key] - before[key]]));
      row.commits = (await page.evaluate(() => window.phase4Commits)) - (reload ? 0 : commits);
      row.layouts = end.LayoutCount - (reload ? 0 : render.LayoutCount);
      row.scriptMs = Math.round(1000 * (end.ScriptDuration - (reload ? 0 : render.ScriptDuration)));
      samples.push(row);
      store();
      console.log(name, row.ms, row.http, row.actions, row.rsc, row.sql.statements);
    }

    const unit = `?unidade=${f.unitId}&mes=2026-10`;
    const route = `/financeiro/lancamentos?unidade=${f.headquartersId}&mes=2026-11`;
    const wait = () => page.locator('.finance-transaction-results[aria-busy="false"]:visible').waitFor();
    const more = button(page, "Mais Filtros");
    const open = async row => {
      await page.goto(route, { waitUntil: "commit" });
      await page.waitForFunction(() => document.querySelector(".finance-main"));
      row.shellMs = Math.round(await page.evaluate(() => performance.now()));
      await page.waitForFunction(() => document.querySelector("main tbody")?.innerText.includes("Oferta de culto"));
      row.usefulMs = Math.round(await page.evaluate(() => performance.now()));
      await more.click();
      await page.locator('select[name="direction"]:visible').waitFor();
      row.interactiveMs = Math.round(await page.evaluate(() => performance.now()));
    };
    await sample("initial", open);
    await sample("warm", open);
    for (let round = 0; round < 3; round++) {
      await sample("eightFilters", async row => {
        row.steps = [];
        for (const [key, value] of [["direction", "INCOME"], ["direction", "EXPENSE"], ["direction", "ALL"],
          ["status", "CONFIRMED"], ["status", "ALL"], ["categoryId", f.offeringId], ["categoryId", ""], ["cashboxId", f.boxes[f.headquartersId].cash]]) {
          const start = performance.now();
          await page.locator(`select[name="${key}"]:visible`).selectOption(value);
          await page.waitForURL(url => (url.searchParams.get(key) ?? "") === (value === "ALL" ? "" : value));
          await wait();
          row.steps.push(Math.round(performance.now() - start));
        }
      });
      await sample("clear", async () => {
        await button(page, "Limpar filtros").click();
        await page.waitForURL(url => !url.searchParams.has("cashboxId"));
        await wait();
      });
    }
    await sample("dateRange", async () => {
      await page.locator(".finance-period-trigger:visible").click();
      await button(page, "Últimos 7 dias").click();
      await button(page, "Aplicar").click();
      await page.waitForURL(url => url.searchParams.has("dateFrom"));
      await wait();
    });
    await sample("month", async () => {
      await page.locator(".finance-period-trigger:visible").click();
      await button(page, "Mês").click();
      await page.getByLabel("Mês da movimentação", { exact: true }).fill("2026-10");
      await button(page, "Aplicar").click();
      await page.waitForURL(url => url.searchParams.get("mes") === "2026-10" && !url.searchParams.has("dateFrom"));
      await wait();
    });
    await sample("unit", async () => {
      await page.getByRole("combobox", { name: "Congregação", exact: true }).selectOption(f.unitId);
      await page.waitForURL(url => url.searchParams.get("unidade") === f.unitId);
      await wait();
    });
    const dialog = page.getByRole("dialog");
    await sample("lookup", async () => {
      await button(page, "Nova entrada").click();
      await dialog.getByRole("textbox", { name: "Nome para busca" }).fill("Fictício");
      await Promise.all([page.waitForResponse(r => r.request().headers()["next-action"] && r.ok()), button(dialog, "Buscar pessoa").click()]);
    });
    page.once("dialog", d => d.accept());
    await page.getByLabel("Fechar modal").click();
    await sample("entry", async () => {
      await button(page, "Nova entrada").click();
      await dialog.getByLabel("Valor (R$)", { exact: true }).waitFor();
    });
    await dialog.getByLabel("Data", { exact: true }).fill("2026-10-13");
    await dialog.getByRole("combobox", { name: "Caixa ou conta" }).selectOption(f.boxes[f.unitId].cash);
    await dialog.getByRole("combobox", { name: /Identificação/ }).selectOption("UNREGISTERED");
    await dialog.getByLabel("Nome da pessoa", { exact: true }).fill("Fictício " + randomUUID());
    await dialog.getByRole("combobox", { name: "Categoria", exact: true }).selectOption(f.offeringId);
    await dialog.getByLabel("Valor (R$)", { exact: true }).fill("1,23");
    await sample("saveContinue", async () => {
      await button(dialog, "Salvar e continuar").click();
      await dialog.getByRole("status").filter({ hasText: "confirmado" }).waitFor();
    });
    page.once("dialog", d => d.accept());
    await page.getByLabel("Fechar modal").click();
    await sample("detail", async () => {
      await page.getByRole("button", { name: /^Detalhes / }).first().click();
      await button(page, "Opções do lançamento").waitFor();
    });
    phase = "preparePayable";
    await page.goto("/financeiro/contas-a-pagar" + unit);
    await button(page, "Nova conta").click();
    const account = "Fictícia " + randomUUID().slice(0, 8);
    await dialog.getByLabel("Nome da conta").fill(account);
    await dialog.getByRole("combobox", { name: "Categoria" }).selectOption(f.expenseId);
    await dialog.getByLabel("Vencimento", { exact: true }).fill("2026-10-15");
    await sample("payable", async () => {
      await button(dialog, "Salvar conta").click();
      await button(page, "Detalhes: " + account).first().waitFor();
    });
    phase = "prepareCatalog";
    await page.goto("/financeiro/configuracoes" + unit);
    await button(page, "Categorias").click();
    await button(page, "Novo cadastro").click();
    const category = "Fictícia " + randomUUID().slice(0, 8);
    await dialog.getByLabel("Nome", { exact: true }).fill(category);
    await sample("catalog", async () => {
      await button(dialog, "Salvar cadastro").click();
      await page.getByText(category, { exact: true }).first().waitFor();
    });
    phase = "prepareRule";
    await button(page, "Regras do demonstrativo").click();
    await page.getByLabel("Descrição do item", { exact: true }).first().fill("Regra fictícia " + randomUUID().slice(0, 8));
    await sample("rules", async () => {
      await button(page, "Salvar regras").click();
      await page.getByText(/Regras salvas/).first().waitFor();
    });
    phase = "prepareBank";
    const book = new ExcelJS.Workbook(), sheet = book.addWorksheet("LANÇAMENTOS");
    sheet.addRow(["EXTRATO CONTA CORRENTE"]);
    sheet.addRow(["DATA", "DOCUMENTO", "HISTÓRICO", "INFORMAÇÕES COMPLEMENTARES", "VALOR"]);
    sheet.addRow(["22/10/2026", "PIX", "PIX RECEBIDO", randomUUID(), 100]);
    await page.goto("/financeiro/lancamentos/importacoes" + unit);
    await page.getByLabel("Extrato XLSX do Sicoob").setInputFiles({
      name: "ficticio.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: Buffer.from(await book.xlsx.writeBuffer()),
    });
    await sample("prepareImport", async () => {
      await button(page, "Preparar importação").click();
      await button(page, "Conferir linha 3").waitFor();
    });
    await button(page, "Conferir linha 3").click();
    await page.getByText("Mais opções", { exact: true }).click();
    await page.getByLabel("Motivo da decisão").fill("Conferência adiada no teste local");
    await sample("importDecision", async () => {
      await button(page, "Ignorar item").click();
      await button(page, "Restaurar pendência").waitFor();
    });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false, latency: 220, downloadThroughput: 200000, uploadThroughput: 90000,
    });
    await sample("slow", open);
    await sample("slowDialog", async () => {
      await button(page, "Nova entrada").click();
      await dialog.getByLabel("Valor (R$)", { exact: true }).waitFor();
    });
    await sample("slowLookup", async () => {
      await dialog.getByRole("textbox", { name: "Nome para busca" }).fill("Fictício");
      await Promise.all([page.waitForResponse(r => r.request().headers()["next-action"] && r.ok()), button(dialog, "Buscar pessoa").click()]);
    });
  } catch (error) {
    throw new Error("Measurement failed at " + phase + " (" + error.name + ")");
  } finally {
    await browser.close();
  }
}

// Reproduce the member UI fixture with balanced ledger entries, including
// the canceled record. The older visual fixture inserts transactions directly.
export function prepareMemberStatement(env) {
  assert.equal(assertLab(env), "supabase_db_eclesiaf3");
  const path = env.E2E_MEMBER_REPORT_FIXTURE;
  const m = json(path);
  const [church, other] = m.churches, unit = m.congregations[0], member = m.members[0];
  for (const id of [church, other, unit, member]) assert.match(id, /^[0-9a-f-]{36}$/i);
  const actor = randomUUID(), foreign = randomUUID();
  const query = source => localSql(source, env);
  const count = () => query(`select count(*) from public.financial_transactions
    where church_id='${church}' and member_id='${member}' and deleted_at is null;`);
  if (m.financeCategories) {
    assert.equal(count(), "25");
    return;
  }
  assert.equal(count(), "0");
  const result = query(`begin;
    insert into auth.users(id,email) values ('${actor}','finance-${actor}@example.invalid');
    insert into public.profiles(id,full_name,status) values ('${actor}','Finance test','ACTIVE')
      on conflict(id) do update set status='ACTIVE';
    insert into public.user_church_access(profile_id,church_id,role,access_scope,status)
      values ('${actor}','${church}','ADMIN','CHURCH','ACTIVE');
    insert into public.financial_categories(id,church_id,name,category_type)
      values ('${foreign}','${other}','Categoria de outra igreja','INCOME');
    set local role authenticated;
    set local "request.jwt.claim.sub"='${actor}';
    do $$
    declare c uuid:='${church}'; u uuid:='${unit}'; method uuid; box uuid; dep uuid; cat uuid; tx jsonb;
    begin
      method:=(public.save_finance_catalog(c,jsonb_build_object('entity','PAYMENT_METHOD','congregationId',u,'name','Espécie','kind','CASH'))->>'id')::uuid;
      box:=(public.save_finance_catalog(c,jsonb_build_object('entity','CASHBOX','congregationId',u,'name','Caixa','kind','CASH','openingDate','2026-01-01','openingCents',0,'paymentMethodIds',jsonb_build_array(method)))->>'id')::uuid;
      dep:=(public.save_finance_catalog(c,jsonb_build_object('entity','DEPARTMENT','congregationId',u,'name','Tesouraria','effectiveMonth','2026-01','reason','Configuração de teste','participatesInBase',true))->>'id')::uuid;
      for i in 1..25 loop
        if i in (1,23) then
          cat:=(public.save_finance_catalog(c,jsonb_build_object('entity','CATEGORY','congregationId',u,
            'name',case when i=1 then 'Ofertas missionárias' else 'Categoria fictícia do membro' end,
            'direction','INCOME','departmentId',dep))->>'id')::uuid;
        end if;
        tx:=public.execute_finance_command(c,jsonb_build_object('kind','RECORD','operationKey',gen_random_uuid(),
          'congregationId',u,'mode','SINGLE','direction','INCOME','date','2026-11-01','cashboxId',box,'paymentMethodId',method,
          'contributor',jsonb_build_object('kind','MEMBER','memberId','${member}'),
          'items',jsonb_build_array(jsonb_build_object('categoryId',cat,'departmentId',dep,'amountCents',1000))));
      end loop;
      perform public.execute_finance_command(c,jsonb_build_object('kind','CANCEL_TRANSACTION','operationKey',gen_random_uuid(),
        'congregationId',u,'id',tx#>>'{transactionIds,0}','expectedRevision',1,'reason','Cancelamento fictício'));
    end $$;
    select json_object_agg(case when name='Ofertas missionárias' then 'mission' else 'other' end,id)
      from public.financial_categories where church_id='${church}' and deleted_at is null
      and name in ('Ofertas missionárias','Categoria fictícia do membro');
    commit;`);
  m.financeCategories = { ...JSON.parse(result), foreign };
  assert.equal(count(), "25");
  writeFileSync(path, JSON.stringify(m), { mode: 0o600 });
}
