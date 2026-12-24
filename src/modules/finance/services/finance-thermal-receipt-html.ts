import "server-only";
import type { ThermalReceipt } from "./finance-thermal-receipt";

export const receiptPolicy = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
const escape = (value: string) => value.replace(/[&<>"']/g, char =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

export function renderFinanceThermalHtml(data: ThermalReceipt) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${receiptPolicy}">
<title>Comprovante</title><style>
@page { size:auto; margin:3mm 0 }
* { box-sizing:border-box }
html,body { padding:0; margin:0; background:white; color:black }
main { width:100%; max-width:58mm }
article { width:48mm; max-width:100%; margin:0 auto; overflow-wrap:anywhere; font:12px/1.35 Helvetica,"Helvetica Neue",Arial,sans-serif }
header,footer { text-align:center; break-inside:avoid }
header img { width:14mm; height:14mm; object-fit:contain; filter:grayscale(1) contrast(1.2) }
header strong,header b { display:block; font-size:11px; margin:4px 0 }
header b { font-size:10px }
aside { text-align:center; font-weight:bold; border:2px solid; padding:5px; margin:8px 0 }
section,footer { border-top:1px dashed; padding-top:8px; margin-top:8px }
.item { margin-bottom:8px; break-inside:avoid }
.row { display:flex; justify-content:space-between; flex-wrap:wrap; gap:4px 8px; break-inside:avoid }
.row strong { min-width:0 }
.row span { margin-left:auto; white-space:nowrap }
.total { font-size:18px; font-weight:bold }
.total span { font-size:clamp(10px, calc(48mm / var(--digits)), 18px) }
footer { font-size:11px }
footer div+div { margin-top:6px }
footer div:last-child { font-size:8px }
</style></head><body><main><article>
<header>${data.logo ? `<img alt="" src="${escape(data.logo)}">` : ""}
<strong>${escape(data.church)}</strong><b>${escape(data.unit)}</b>${escape(data.title)}</header>
${data.warning ? `<aside>${escape(data.warning)}</aside>` : ""}
<section><strong>${escape(data.person)}</strong><br>${escape(data.date)}<br>${escape(data.payment)}</section>
<section>${data.items.map(item => `<div class="item"><div class="row"><strong>${escape(item.category)}</strong><span>${escape(item.amount)}</span></div><small>${escape(item.detail)}</small></div>`).join("")}</section>
<section class="row total">Total <span style="--digits:${Math.ceil(data.total.length * 0.62)}">${escape(data.total)}</span></section>
<footer>${data.footer.map(line => `<div>${escape(line)}</div>`).join("")}</footer>
</article></main></body></html>`;
}
