// Guarded local browser test. Only prepares drafts and previews, never posts.
import { chromium } from "playwright";
import { PDFDocument,StandardFonts } from "pdf-lib";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync,writeFileSync,existsSync,readdirSync } from "node:fs";
import { z } from "zod";
const docker = ["--context", "colima-eclesia"];
assert.match(readFileSync("supabase/config.toml", "utf8"), /^project_id\s*=\s*"eclesiaf3"$/m);
assert.ok(!existsSync("supabase/.temp/project-ref") &&
  !readdirSync(".").some(name => name.startsWith(".env") && name !== ".env.example"));
assert.match(execFileSync("docker", ["context", "inspect", "colima-eclesia", "--format", "{{.Endpoints.docker.Host}}"],
  { encoding: "utf8" }).trim(), /^unix:\/\/.*\/eclesia\/docker.sock$/);
const f = JSON.parse(readFileSync("tmp/finance-e2e-fixture.json", "utf8"));

const unit=z.uuid().parse(f.unitId);
const account=z.uuid().parse(f.boxes[unit].bank),church=z.uuid().parse(f.churchId);
function scalar(input) {
  return Number(execFileSync("docker",[...docker,"exec","-i","supabase_db_eclesiaf3","psql","-XqAt",
    "-v","ON_ERROR_STOP=1","-U","postgres","-d","postgres"],{input,encoding:"utf8"}).trim());
}
const countDrafts = hash => scalar(`select count(*) from public.finance_bank_import_batches where church_id='${church}'
  and congregation_id='${unit}' and cashbox_id='${account}' and deleted_at is null and file_hash='${hash}';`);
const baseURL="http://127.0.0.1:3268";
async function plan(size){
 const doc=await PDFDocument.create(), page=doc.addPage(),font=await doc.embedFont(StandardFonts.Helvetica);
 [["Classificação","Nome da Conta","Chamada"],["3","Receitas","0001"],["3.01","Doações","0002"]]
   .forEach((row,i)=>row.forEach((cell,j)=>page.drawText(cell,{font,size:9,x:[24,150,510][j],y:720-i*16})));
 const b=Buffer.from(await doc.save()), at=b.lastIndexOf("startxref");
 return Buffer.concat([b.subarray(0,at),Buffer.alloc(size-b.length,32),b.subarray(at)]);
}
async function bank(size){
 const book=new ExcelJS.Workbook(), sheet=book.addWorksheet("LANÇAMENTOS");
 sheet.addRow(["EXTRATO CONTA CORRENTE"]);
 sheet.addRow(["DATA","DOCUMENTO","HISTÓRICO","INFORMAÇÕES COMPLEMENTARES","VALOR"]);
 sheet.addRow(["22/10/2026","PIX","PIX RECEBIDO",randomUUID(),100]);
 const zip=await JSZip.loadAsync(await book.xlsx.writeBuffer());
 const xml="xl/workbook.xml", content=await zip.file(xml).async("string");
 const save=()=>zip.generateAsync({type:"nodebuffer",compression:"STORE"});
 zip.file(xml,content,{createFolders:false});
 const padding=size-(await save()).length;
 zip.file(xml,content+" ".repeat(padding),{createFolders:false});
 return save();
}
const browser=await chromium.launch(), samples=[];
try {
 const page=await browser.newPage({baseURL,storageState:"tmp/finance-admin-session.json"});
 page.setDefaultTimeout(30000);
 await page.route("**/*",r=>new URL(r.request().url()).origin===baseURL?r.continue():r.abort());
 let requests=[];
 page.on("request",r=>{
   if(r.headers()["next-action"] && r.headers()["content-type"]?.includes("multipart/form-data"))
     requests.push(r.postDataBuffer()?.length);
 });
 const btn=name=>page.getByRole("button",{name,exact:true}).filter({visible:true}).first();
 for(const format of ["pdf","xlsx"]){
   const pdf=format==="pdf";
   let replay;
   const sizes=[4194304,4194305,4499999,4500000,4500001,5242880,5242881];
   for(const size of pdf?sizes:[...sizes,5242880]){
     const repeated=Boolean(!pdf && size===5242880 && replay);
     await page.goto("/financeiro/"+(pdf?"configuracoes":"lancamentos/importacoes")+"?unidade="+unit+"&mes=2026-10");
     await page.waitForLoadState("networkidle");
     if(pdf) {
       await btn("Contabilidade").click();
       await btn("Gerenciar plano de contas").click();
       await page.getByLabel("Importar plano em PDF").last().waitFor({state:"attached"});
     }
     const buffer=repeated?replay:await (pdf?plan:bank)(size);
     if(!pdf && size===5242880) replay=buffer;
     const hash=createHash("sha256").update(buffer).digest("hex");
     if(!pdf) assert.equal(countDrafts(hash),repeated?1:0);
     assert.equal(buffer.length,size);
     requests=[];
     const form=page.locator("form.bank-import-card:visible").last();
     const input=pdf?page.getByLabel("Importar plano em PDF").last():form.getByLabel("Extrato XLSX do Sicoob");
     if(!pdf) await form.locator('select[name="cashboxId"]').selectOption(f.boxes[unit].bank);
     await input.setInputFiles({name:"ficticio."+format,mimeType:pdf?"application/pdf":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",buffer});
     if(size>5242880) await page.getByText(/até 5 MB/).filter({visible:true}).last().waitFor();
     else if(pdf) await page.getByText(/PDF lido. 2 contas/).filter({visible:true}).last().waitFor();
     else {
       await form.getByText("ficticio.xlsx").waitFor();
       await form.getByRole("button",{name:"Preparar importação"}).click();
       await btn("Conferir linha 3").waitFor().catch(async () => {
         const notices = ["envio não foi concluído","XLSX válido","não foi possível","Já existe","importado"];
         console.log("Error",size,requests,await Promise.all(notices.map(t=>page.getByText(t,{exact:false}).count())));
         throw new Error("import preview unavailable");
       });
     }
     console.log(format,size,requests);
     assert.equal(requests.length,size>5242880?0:size>4194304?2:1);
     assert.ok(requests.every(x=>x>0&&x<4500000));
     if(!pdf) assert.equal(countDrafts(hash),size<=5242880?1:0);
     samples.push({format,size,requests,repeated,accepted:size<=5242880});
     writeFileSync("tmp/phase5-uploads.json",JSON.stringify(samples));
   }
 }
 assert.equal(scalar("select count(*) from storage.objects where bucket_id='finance-import-parts';"),0);
}finally{await browser.close()}
