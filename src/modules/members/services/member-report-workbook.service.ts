import "server-only";
import ExcelJS from "exceljs";
import { Writable } from "node:stream";
import { formatPdfIssuedAt, churchPastorsLabel } from "@/lib/pdf/church-document";
import { MEMBER_REPORT_TITLES } from "../constants/member-report-fields";
import type { MemberReportDocument, MemberRoleReportDocument, PrintableMemberReport } from "../types/member-report.types";

function rowStyles(shaded: boolean) {
  const text: Partial<ExcelJS.Style> = {
    numFmt: "@",
    font: { name: "Calibri", size: 11, color: { argb: "FF0A294F" } },
    alignment: { vertical: "middle", wrapText: true },
  };
  if (shaded) text.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8F8F9" } };
  return { text, date: { ...text, numFmt: "dd/mm/yyyy" } };
}

function excelDate(text: string) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(text)) return null;
  const [day, month, year] = text.split("/");
  const date = new Date(`${year}-${month}-${day}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function createMemberReportWorkbook(data: PrintableMemberReport): Promise<Buffer> {
  // Commit each row immediately, retaining just the compressed file until the audit succeeds.
  const chunks: Buffer[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding, done) {
      chunks.push(chunk);
      done();
    },
  });
  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({ stream, useStyles: true });
  workbook.creator = "Eklesias";
  workbook.created = new Date(data.issuedAt);
  const count = data.columns.length;
  const summary = data.kind === "roles";
  const people = summary ? data.memberCount : data.rows.length;
  const noun = summary ? "pessoa" : "membro";
  const sheet = workbook.addWorksheet(summary ? "Cargos" : "Membros", { views: [{ state: "frozen", ySplit: 6 }],
    pageSetup: { paperSize: 9, orientation: count > 5 ? "landscape" : "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "1:6" },
    headerFooter: { oddFooter: summary ? "&LCargos por congregação&R Página &P de &N" : "&LListagem de membros&R Página &P de &N" } });
  sheet.columns = data.columns.map((column) => ({ width: column.width }));
  [data.church.name, MEMBER_REPORT_TITLES[data.kind], `Emitido em ${formatPdfIssuedAt(data.issuedAt)} · ${people} ${noun}${people === 1 ? "" : "s"}`, data.filters.join(" · "), [churchPastorsLabel(data.church), data.scopeLabel].filter(Boolean).join(" · ")].forEach((text, index) => {
    sheet.mergeCells(index + 1, 1, index + 1, count);
    const cell = sheet.getCell(index + 1, 1); cell.value = text;
    cell.font = { name: "Calibri", size: index === 0 ? 16 : 11, bold: index < 2, color: { argb: index < 2 ? "FFFFFFFF" : "FF5C6B82" } };
    cell.alignment = { vertical: "middle", wrapText: true };
    if (index < 2) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0A294F" } };
    sheet.getRow(index + 1).height = index === 0 ? 36 : 30;
  });
  sheet.getCell("A2").border = { bottom: { style: "medium", color: { argb: "FFDBB03B" } } };
  sheet.addRow(data.columns.map((c) => c.label)); sheet.getRow(6).height = 36;
  sheet.getRow(6).eachCell((cell) => { cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0A294F" } }; cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } }; cell.alignment = { vertical: "middle", wrapText: true }; });
  sheet.getRow(6).commit();
  const lastRow = summary ? writeRoleSections(sheet, data) : writeMembers(sheet, data);
  if (!people) {
    sheet.addRow([summary ? "Nenhuma pessoa encontrada para estes filtros." : "Nenhum membro encontrado para este relatório."]);
    sheet.mergeCells(7, 1, 7, count);
    sheet.getRow(7).height = 30;
  }
  sheet.pageSetup.printArea = `A1:${sheet.getColumn(count).letter}${Math.max(7, lastRow)}`;
  sheet.commit();
  await workbook.commit();
  return Buffer.concat(chunks);
}

function writeRoleSections(sheet: ExcelJS.Worksheet, data: MemberRoleReportDocument) {
  const styles = [rowStyles(true).text, rowStyles(false).text];
  let lastRow = 6;
  for (const section of data.sections) {
    const heading = sheet.addRow([section.title]);
    sheet.mergeCells(heading.number, 1, heading.number, data.columns.length);
    heading.getCell(1).style = {
      ...styles[1],
      font: { ...styles[1].font, bold: true, size: 12 },
      fill: { type: "pattern", pattern: "solid", fgColor: { argb: "FFDFE8F5" } },
    };
    heading.height = Math.max(30, Math.ceil(section.title.length / 70) * 18 + 12);
    heading.commit();
    section.rows.forEach((item, index) => {
      const row = sheet.addRow([item.order, item.role, item.quantity, item.percentage]);
      const style = styles[index % 2];
      row.eachCell({ includeEmpty: true }, (cell, column) => {
        cell.style = {
          ...style,
          font: item.order === null ? { ...style.font, bold: true } : style.font,
          numFmt: column === 2 ? "@" : column === 4 ? "0.00%" : "0",
        };
      });
      row.height = Math.max(24, Math.ceil(item.role.length / 45) * 16 + 10);
      lastRow = row.number;
      row.commit();
    });
  }
  return lastRow;
}

function writeMembers(sheet: ExcelJS.Worksheet, data: MemberReportDocument) {
  const count = data.columns.length;
  // ExcelJS caches serialized styles by object identity. Never mutate them after assignment.
  const styles = [rowStyles(true), rowStyles(false)];
  data.rows.forEach((item, index) => {
    const row = sheet.addRow([]);
    const style = styles[index % 2];
    let height = 30;
    for (let i = 0; i < count; i++) {
      const column = data.columns[i];
      const text = item.values[column.key] ?? "";
      const date = column.format === "date" ? excelDate(text) : null;
      const cell = row.getCell(i + 1);
      cell.value = date ?? text;
      cell.style = date ? style.date : style.text;
      height = Math.max(height, Math.ceil(text.length / (column.width - 3)) * 16 + 12);
    }
    row.height = Math.min(409, height);
    row.commit();
  });
  sheet.autoFilter = { from: { row: 6, column: 1 }, to: { row: Math.max(6, 6 + data.rows.length), column: count } };
  return 6 + data.rows.length;
}
