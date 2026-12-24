import "server-only";

import { startOrganizationReportWorkbook } from "@/modules/organization/services/organization-report-workbook.service";
import { formatAssetAmount, formatAssetNumber } from "../utils/asset-format";
import type { AssetReport } from "./asset-export.service";

export async function createAssetCategoryWorkbook(report: AssetReport) {
  const { workbook, finish } = startOrganizationReportWorkbook(report.issuedAt);
  const sheet = workbook.addWorksheet("Patrimônio", {
    views: [{ state: "frozen", ySplit: 6 }],
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "1:6" },
    headerFooter: { oddFooter: "&LPatrimônio da Catedral&R Página &P de &N" },
  });
  sheet.columns = [23, 42, 42, 18, 32, 16].map(width => ({ width }));
  const issued = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
  }).format(new Date(report.issuedAt));
  const total = formatAssetAmount(report.amount);
  const summary = [
    report.church.name, "Patrimônio da Catedral · " + report.category,
    `Emitido em ${issued} · Uso interno`,
    `Cadastros: ${report.items.length.toLocaleString("pt-BR")}     Unidades: ${report.units.toLocaleString("pt-BR")}`,
    `Valor total: ${total}${report.hasEstimates ? " · Inclui estimativas" : ""}`,
  ];
  summary.forEach((value, i) => {
    sheet.mergeCells(i + 1, 1, i + 1, 6);
    const row = sheet.getRow(i + 1);
    row.getCell(1).value = value;
    row.height = i === 0 ? 36 : 25;
  });
  sheet.addRow(["Código", "Bem", "Local", "Quantidade", "Valor total", "Estimado"]);
  for (let i = 1; i <= 6; i++) {
    const row = sheet.getRow(i);
    const dark = i <= 2 || i === 6;
    if (i === 6) row.height = 28;
    row.eachCell(cell => {
      cell.font = { name: "Calibri", size: i === 1 ? 16 : 11, bold: dark, color: { argb: dark ? "FFFFFFFF" : "FF0A294F" } };
      cell.alignment = { vertical: "middle", indent: 1 };
      if (dark) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0A294F" } };
    });
  }
  sheet.getRow(6).commit();
  report.items.forEach((item, index) => {
    // Excel retains only 15 significant digits. Preserve larger amounts as exact text.
    const numeric = item.amount.split(".")[0].length <= 13;
    const row = sheet.addRow([
      formatAssetNumber(item.assetNumber), item.name, item.location || "Não informado", item.quantity,
      numeric ? Number(item.amount) : formatAssetAmount(item.amount), item.isEstimated ? "Sim" : "Não",
    ]);
    row.height = Math.max(28, Math.ceil(Math.max(item.name.length, item.location?.length ?? 0) / 32) * 16 + 10);
    row.eachCell(cell => {
      cell.alignment = { vertical: "middle", wrapText: true, indent: 1 };
      if (index % 2 === 0) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8F8F9" } };
    });
    if (numeric) row.getCell(5).numFmt = '"R$" #,##0.00';
    row.commit();
  });
  return finish(sheet, report.items.length, 6);
}
