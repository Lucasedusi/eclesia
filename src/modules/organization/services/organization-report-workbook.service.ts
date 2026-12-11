import "server-only";

import { Writable } from "node:stream";
import ExcelJS from "exceljs";

function rowStyles(shaded: boolean) {
  const number: Partial<ExcelJS.Style> = {
    font: { name: "Calibri", size: 11, color: { argb: "FF0A294F" } },
    alignment: { vertical: "middle", wrapText: true },
  };
  if (shaded) number.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8F8F9" } };
  return { number, text: { ...number, numFmt: "@" } };
}

export function startOrganizationReportWorkbook(issuedAt: string) {
  // Release the worksheet rows as they are written. Keep the archive private until the audit succeeds.
  const chunks: Buffer[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding, done) {
      chunks.push(chunk);
      done();
    },
  });
  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({ stream, useStyles: true });
  workbook.creator = "Eclésias";
  workbook.created = new Date(issuedAt);
  const styles = [rowStyles(true), rowStyles(false)];

  function commitRow(row: ExcelJS.Row, index: number) {
    const style = styles[index % 2];
    row.eachCell(cell => {
      cell.style = cell.type === ExcelJS.ValueType.Number ? style.number : style.text;
    });
    row.commit();
  }

  async function finish(sheet: ExcelJS.Worksheet, rows: number, columns: number) {
    sheet.autoFilter = { from: { row: 6, column: 1 }, to: { row: 6 + rows, column: columns } };
    sheet.pageSetup.printArea = `A1:${sheet.getColumn(columns).letter}${Math.max(7, 6 + rows)}`;
    sheet.commit();
    await workbook.commit();
    return Buffer.concat(chunks);
  }

  return { workbook, commitRow, finish };
}
