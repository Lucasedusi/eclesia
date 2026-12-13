// Single-session functional diagnostics, scoped to the disposable local archive.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import { z } from "zod";

const docker = ["--context", "colima-eclesia"];
assert.match(readFileSync("supabase/config.toml", "utf8"), /^project_id\s*=\s*"eclesiaf3"$/m);
assert.ok(!existsSync("supabase/.temp/project-ref") &&
  !readdirSync(".").some(name => name.startsWith(".env") && name !== ".env.example"));
assert.match(execFileSync("docker", ["context", "inspect", "colima-eclesia", "--format", "{{.Endpoints.docker.Host}}"],
  { encoding: "utf8" }).trim(), /^unix:\/\/.*\/eclesia\/docker.sock$/);
const f = JSON.parse(readFileSync("tmp/finance-e2e-fixture.json", "utf8"));
const [c, hq, unit] = [f.churchId, f.headquartersId, f.unitId, f.sessions.admin, f.memberId].map(id => z.uuid().parse(id));

import ExcelJS from "exceljs";
import { request, chromium } from "playwright";
import { randomUUID } from "node:crypto";
const baseURL="http://127.0.0.1:3268";
const dir="tmp/"+z.enum(["before5","after5"]).parse(process.argv[2]);
mkdirSync(dir,{recursive:true,mode:0o700});
const admin={baseURL,storageState:"tmp/finance-admin-session.json"};
const client=await request.newContext(admin);
const memberClient=await request.newContext({baseURL,storageState:"tmp/member-reports/full.json"});
const m=JSON.parse(readFileSync("tmp/member-reports/fixture.json","utf8"));
const reports=[], month="2026-11", date="2026-11-02";
const period={startMonth:"2026-10",endMonth:month,includeTransfer:true,includePrebend:true};
const daily={type:"DAILY",date,presentation:"SUMMARY",includePayments:true};
const entries={
  synthetic:{type:"SYNTHETIC",month,congregationId:hq},
  analytic:{type:"ANALYTIC",month,congregationId:hq},
  detail:{...daily,presentation:"DETAIL"},summary:daily,
  balances:{type:"DAILY",date,presentation:"BALANCES"},
  informative:{type:"INFORMATIVE",...period,includeChart:true,congregationId:unit},
  category:{type:"CATEGORY",dateFrom:"2026-10-01",dateTo:"2026-11-30",direction:"INCOME",presentation:"DETAILED",categoryIds:[f.offeringId],congregationId:hq},
  ranking:{type:"RANKING",...period,includeInactive:false},
  deliveries:{type:"DELIVERIES",month,filter:"ALL",search:"",includeInactive:false},
};
for(const n of [102,103]) entries["boundary"+n]={...daily,boxIds:Array.from({length:n},()=>randomUUID())};
for(const format of ["pdf","xlsx"]) entries["member-"+format]={format,memberId:m.members[0],filters:{}};
for(const [name,data] of Object.entries(entries)){
  const start=performance.now();
  const res=await (data.format?memberClient:client).post(data.format?"/api/members/finance/reports":"/api/finance/reports/pdf",{data,maxRedirects:0});
  const body=await res.body();
  reports.push({name,status:res.status(),input:Buffer.byteLength(JSON.stringify(data)),bytes:body.length,ms:Math.round(performance.now()-start)});
  console.log(name,res.status(),body.length);
  if(res.ok()){
    assert.match(body.subarray(0,4).toString(),/^(%PDF|PK)/);
    writeFileSync(dir+"/"+name+"."+(data.format??"pdf"),body,{mode:0o600});
  }
}
const reference=JSON.parse(readFileSync("tmp/phase5-reference.json","utf8"));
const sheet=new ExcelJS.Workbook();
await sheet.xlsx.readFile(dir+"/member-xlsx.xlsx");
const cells=[];
sheet.worksheets[0].eachRow((row,i)=>{
  if(i<=7) return;
  const amount=row.getCell(7).value;
  assert.equal(typeof amount,"number");
  cells.push([String(row.getCell(1).value).split("/").reverse().join("-"),Math.round(amount*100)]);
});
assert.deepEqual(cells.sort(),reference.sheet.map(([d,a])=>[d,Math.round(a*100)]).sort());
await client.dispose();
await memberClient.dispose();
writeFileSync(dir+"/metrics.json",JSON.stringify(reports));
const id=execFileSync("docker",[...docker,"exec","-i","supabase_db_eclesiaf3","psql","-XqAt","-U","postgres","-d","postgres"],{
  input:`select id from public.financial_receipts where church_id='${c}' and congregation_id='${unit}' and deleted_at is null and cancelled_at is null order by issued_at,id limit 1;`,encoding:"utf8"
}).trim();
const browser=await chromium.launch();
try{
 const page=await browser.newPage(admin);
 await page.route("**/*",r=>new URL(r.request().url()).origin===baseURL?r.continue():r.abort());
 await page.goto(`/financeiro/comprovantes/${z.uuid().parse(id)}?unidade=${unit}&mes=2026-10`);
 await page.waitForLoadState("networkidle");
 for(const width of [58,80]){
   await page.getByLabel("Largura do papel").filter({visible:true}).last().selectOption(String(width),{timeout:8000});
   await page.getByText("Selecione papel de "+width+" mm",{exact:false}).filter({visible:true}).last().waitFor();
   await page.emulateMedia({media:"print"});
   await page.evaluate(()=>document.fonts.ready);
   const receipt=page.locator(".financial-receipt:visible").last();
   const box=await receipt.evaluate(el=>({width:el.clientWidth,content:el.scrollWidth,height:el.clientHeight}));
   assert.ok(Math.abs(box.width-(width===58?48:80)*96/25.4)<1 && box.width===box.content);
   reports.push({name:"thermal"+width,...box});
   console.log(width,box);
   await page.pdf({path:dir+"/thermal"+width+".pdf",width:width+"mm",height:"210mm",printBackground:true});
   await page.emulateMedia({media:"screen"});
 }
 if (dir.endsWith("after5")) {
   // Closing a pending tab and editing the form must not resurrect its link.
   await page.goto("/financeiro/fluxo-de-caixa?date=2026-11-02");
   await page.getByRole("button",{ name:"Relatórios",exact:true }).click();
   const dialog=page.getByRole("dialog"), button=dialog.getByRole("button",{name:"Gerar PDF"}),
     link=dialog.getByRole("link",{name:"Baixar PDF"});
   let release;
   const held=new Promise(resolve=>{release=resolve;});
   let count=0;
   await page.route("**/api/finance/reports/pdf",async route=>{
     if(++count===1) await held;
     await route.continue();
   });
   const popup=page.context().waitForEvent("page");
   await button.click();
   await (await popup).close();
   release();
   await button.waitFor();
   assert.equal(await link.count(),0);
   await button.click();
   await link.waitFor();
   const first=await link.getAttribute("href");
   await dialog.getByRole("radio",{name:/Detalhado/}).check();
   assert.equal(await link.count(),0);
   await button.click();
   await link.waitFor();
   assert.notEqual(await link.getAttribute("href"),first);
   assert.equal(count,3);
   console.log("Cancellation, retry and filter change verified");
 }
}finally{await browser.close()}
writeFileSync(dir+"/metrics.json",JSON.stringify(reports));
assert.deepEqual(reports.filter(r=>r.name.startsWith("boundary")).map(r=>r.status),
  dir.endsWith("before5")?[403,413]:[403,403]);
assert.ok(reports.every(r=>!r.status||r.name.startsWith("boundary")||r.status===200));
