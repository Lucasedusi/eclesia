// Run serially with vitest run --config scripts/finance-phase5.config.mjs.
// This measures rendering only. The companion SQL test verifies RPC limits.
import { test, vi, expect } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { documentStream } from "@/lib/document-stream";
import ExcelJS from "exceljs";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { createFinanceReportPdf } from "@/modules/finance/services/finance-report-pdf.service";
import { createFinanceDigitalReceiptPdf } from "@/modules/finance/services/finance-digital-receipt-pdf.service";
import { createMemberFinancialPdf,createMemberFinancialWorkbook } from "@/modules/members/services/member-financial-documents.service";
vi.mock("server-only",()=>({}));
const dir = "tmp/phase5-render";
const results = [];
async function measure(format,n,render){
 const cpu = process.cpuUsage(), rss = process.memoryUsage.rss(), start = performance.now();
 const bytes = await render();
 const ms = Math.round(performance.now()-start), usage = process.cpuUsage(cpu);
 const metric = {format,n,ms,bytes:bytes.length,cpuMs:Math.round((usage.user+usage.system)/1000),
   rssBefore:rss,rssAfter:process.memoryUsage.rss(),processPeakKiB:process.resourceUsage().maxRSS};
 if(format==="xlsx"){
   const book=new ExcelJS.Workbook();
   await book.xlsx.load(bytes);
   const sheet=book.worksheets[0];
   expect(sheet.rowCount).toBe(7+n);
   let total=0,valid=true;
   for(let i=0;i<n;i++){
     const row=sheet.getRow(i+8);
     valid &&= row.getCell(1).value==="02/11/2026" && row.getCell(4).value===description(i) &&
       typeof row.getCell(7).value==="number";
     total+=Math.round(row.getCell(7).value*100);
   }
   expect(valid).toBe(true);
   expect(total).toBe(n*113);
 } else {
   const response = new Response(documentStream(bytes,new AbortController().signal));
   const downloaded = Buffer.from(await response.arrayBuffer());
   expect(downloaded.equals(bytes)).toBe(true);
   metric.pages=(await PDFDocument.load(downloaded)).getPageCount();
   expect(metric.pages).toBeGreaterThan(0);
   if(n===21||format==="receipt")writeFileSync(dir+"/"+format+".pdf",bytes);
 }
 results.push(metric);
 writeFileSync(dir+"/metrics.json",JSON.stringify(results));
}
const description=i=>i===0?'=HYPERLINK("fictício")':"Descrição · "+(i+1);
test("serial render, independent workbook readback and pagination",async()=>{
 mkdirSync(dir,{recursive:true});
 const image=await sharp({create:{width:100,height:100,channels:4,background:"#176348"}}).png().toBuffer();
 const logoDataUri="data:image/png;base64,"+image.toString("base64");
 const name="Igreja de Exemplo — Missões",generatedAt="2026-11-02T13:15:00Z",date="2026-11-02";
 const common={generatedAt,emissionId:"FICTICIO",congregationName:"Congregação",congregationAddress:null,
   church:{name,city:"São Paulo",document:null,logoDataUri}};
 const categoryName="Doações",cashboxName="Caixa",cashboxId="b",categoryId="c",paymentMethodName="Pix";
 const receipt={number:"FIN-FICTICIO",direction:"INCOME",churchName:name,churchDocument:null,
   congregationName:"Sede",congregationAddress:null,logoDataUri,personName:"Nome extenso com acentuação ".repeat(10),
   date,registeredAt:generatedAt,paymentMethodName,totalCents:113,
   items:[{categoryName,departmentName:"Missões",classificationName:null,amountCents:113}]};
 await measure("receipt",1,()=>createFinanceDigitalReceiptPdf(receipt));
 for(const n of [0,20,21,500,501,1001,9998,10000,10001]){
   const incomeCents=n*113;
   const summary={count:n,openingCents:0,incomeCents,expenseCents:0,closingCents:incomeCents,
     transferNetCents:0,openingMovementCents:0,adjustmentCents:0};
   const monthly={...common,month:"2026-11",cashboxId:null,cashboxName:null,summary,
     departments:n?[{id:"d",name:"Missões",incomeCents,expenseCents:0}]:[],
     cashboxes:n?[{...summary,id:cashboxId,name:cashboxName}]:[],movements:[]};
   const category={categoryId,categoryName,classificationId:null,classificationName:null,
     direction:"INCOME",amountCents:incomeCents,count:n};
   const rows=Array.from({length:n},(_,i)=>({...category,id:String(i),date,amountCents:113,
     personName:"Pessoa fictícia "+i,description:description(i),departmentName:"Missões",
     documentNumber:null,cashboxId,cashboxName,paymentMethodName}));
   await measure("synthetic",n,()=>createFinanceReportPdf({...monthly,type:"SYNTHETIC",
     categories:n?[category]:[],cashboxCategories:n?[{...category,cashboxId}]:[]}));
   if(n<=9998)await measure("analytic",n,()=>createFinanceReportPdf({...monthly,type:"ANALYTIC",rows}));
   for(const presentation of ["DETAILED","SUMMARY"]){
     if(n>10000 && presentation==="DETAILED") continue;
     await measure("category-"+presentation,n,()=>createFinanceReportPdf({...common,type:"CATEGORY",
       dateFrom:date,dateTo:date,direction:"INCOME",presentation,categoryIds:[categoryId],cashboxId:null,
       cashboxName:null,count:n,totalCents:incomeCents,rows:presentation==="SUMMARY"?[]:rows,
       categories:[{id:categoryId,name:categoryName,status:"INACTIVE",count:n,amountCents:incomeCents}]}));
   }
   const totals={opening:0,income:incomeCents,expense:0,closing:incomeCents};
   for(const presentation of ["DETAIL","SUMMARY"]){
     const items=presentation==="SUMMARY"?[]:rows.map(row=>({identity:row.personName,description:row.description,
       department:"Missões",method:"Pix",cents:113}));
     await measure("daily-"+presentation,n,()=>createFinanceReportPdf({...common,type:"DAILY",date,unitId:"u",box:null,
       presentation,includePayments:true,summary:totals,payments:[{method:"Pix",income:incomeCents,expense:0}],
       boxes:[{...totals,id:cashboxId,name:cashboxName,bankDetails:null,movements:[],categories:n?[
         {name:categoryName,direction:"INCOME",count:n,cents:incomeCents,items}]:[]}]}));
   }
   if(n>10000)continue;
   const member={issuedAt:generatedAt,church:{name,pastorNames:[],logoDataUri,address:"",phone:"",document:""},
     member:{id:"m",name:"Pessoa fictícia",code:"001",congregationName:"Sede"},period:"Novembro",category:null,
     summary:{incomeCents,expenseCents:0,cancelledCents:0,pendingCents:0},
     items:rows.map(row=>({id:row.id,transactionNumber:null,transactionType:"INCOME",description:row.description,
       amount:1.13,transactionDate:date,status:"CONFIRMED",category:categoryName,paymentMethod:"Pix"}))};
   await measure("member",n,()=>createMemberFinancialPdf(member));
   await measure("xlsx",n,()=>createMemberFinancialWorkbook(member));
 }
});
