import "server-only";
import { formatPersonName } from "@/utils/person-name";
import { PDFDocument, type PDFPage } from "pdf-lib";
import { createPdfTextWrapper, drawChurchHeader, drawChurchWatermark, finishChurchPdf, PAGE_HEIGHT, PAGE_MARGIN, PAGE_WIDTH, PDF_COLORS, wrapPdfText } from "@/lib/pdf/church-document";
import { createMemberPdfAssets } from "./member-pdf-assets";
import { MEMBER_REPORT_TITLES } from "../constants/member-report-fields";
import type { MemberReportDocument, PrintableMemberReport } from "../types/member-report.types";

export async function createMemberReportPdf(data: PrintableMemberReport, churchId?: string): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const assets = await createMemberPdfAssets(document, data.church, churchId);
  const wrap = createPdfTextWrapper();
  const { regular, bold } = assets;
  const landscape = data.kind === "birthdays" || data.kind === "custom" && (data.columns.length === 6 || data.columns.some((c) => ["full_address", "notes", "inactive_reason"].includes(c.key)));
  const width = landscape ? PAGE_HEIGHT : PAGE_WIDTH, height = landscape ? PAGE_WIDTH : PAGE_HEIGHT;
  const contentWidth = width - PAGE_MARGIN * 2, bottom = height - 57, title = MEMBER_REPORT_TITLES[data.kind];
  const minimums = data.columns.map((column) => {
    const sample = column.key === "member_code" ? "MEM000000" : column.key === "cpf" ? "000.000.000-00" : column.key === "whatsapp" ? "(00) 00000-0000" : column.format === "date" ? "00/00/0000" : "";
    const heading = Math.max(...column.label.toLocaleUpperCase("pt-BR").split(/\s+/).map((word) => bold.widthOfTextAtSize(word, 8)));
    return Math.max(48, heading + 16, regular.widthOfTextAtSize(sample, 9) + 16);
  });
  const widths = data.columns.map(() => 0), flexible = new Set(data.columns.map((_, i) => i));
  let remainingWidth = contentWidth;
  while (flexible.size) {
    const weights = [...flexible].reduce((sum, i) => sum + data.columns[i].weight, 0);
    const narrow = [...flexible].filter((i) => remainingWidth * data.columns[i].weight / weights < minimums[i]);
    if (!narrow.length) { for (const i of flexible) widths[i] = remainingWidth * data.columns[i].weight / weights; break; }
    for (const i of narrow) { widths[i] = minimums[i]; remainingWidth -= widths[i]; flexible.delete(i); }
  }
  let page: PDFPage, cursor = 0;
  function draw(text: string, x: number, top: number, size = 9, font = regular, color = PDF_COLORS.navy) {
    if (text) page.drawText(text, { x, y: height - top - size, size, font, color });
  }
  function newPage() {
    page = document.addPage([width, height]); drawChurchWatermark(page, assets);
    cursor = drawChurchHeader(page, data.church, assets, {
      verticalAlign: "center",
      detailLines: data.church.pastorNames?.length ? [`Presidentes: ${data.church.pastorNames.map(formatPersonName).join(" e ")}`] : [],
    }) + 24;
  }
  function paragraph(text: string, size = 9, font = regular, color = PDF_COLORS.muted) {
    if (!text) return;
    for (const line of wrapPdfText(text, font, size, contentWidth)) {
      if (cursor + size + 5 > bottom) newPage();
      draw(line, PAGE_MARGIN, cursor, size, font, color); cursor += size + 5;
    }
    cursor += 7;
  }
  const headerLines = data.columns.map((c, i) => wrapPdfText(c.label.toLocaleUpperCase("pt-BR"), bold, 8, widths[i] - 14));
  const headerHeight = Math.max(...headerLines.map((lines) => lines.length)) * 11 + 16;
  function cellX(line: string, x: number, index: number, font: typeof regular, size: number) {
    return data.kind === "roles" && index >= 2
      ? x + widths[index] - 7 - font.widthOfTextAtSize(line, size)
      : x + 7;
  }
  function header(firstRowSpace = 38, section?: string) {
    // Keep the heading with at least the first row (or the empty-state message).
    const lines = section ? wrap(section, bold, 11, contentWidth) : [];
    const titleHeight = lines.length ? lines.length * 16 + 7 : 0;
    if (cursor + titleHeight + headerHeight + firstRowSpace > bottom) newPage();
    lines.forEach((line, index) => draw(line, PAGE_MARGIN, cursor + index * 16, 11, bold));
    cursor += titleHeight;
    page.drawRectangle({ x: PAGE_MARGIN, y: height - cursor - headerHeight, width: contentWidth, height: headerHeight, color: PDF_COLORS.navy });
    let x = PAGE_MARGIN;
    headerLines.forEach((lines, i) => { lines.forEach((line, n) => draw(line, cellX(line, x, i, bold, 8), cursor + 8 + n * 11, 8, bold, PDF_COLORS.white)); x += widths[i]; });
    cursor += headerHeight;
  }
  newPage();
  paragraph(title.toLocaleUpperCase("pt-BR"), 17, bold, PDF_COLORS.navy);
  const noun = data.kind === "roles" ? "pessoa" : data.kind === "birthdays" ? "aniversariante" : "membro";
  const count = data.kind === "roles" ? data.memberCount : data.rows.length;
  paragraph(`${count} ${noun}${count === 1 ? "" : "s"}`);
  paragraph(data.scopeLabel); paragraph(data.filters.filter((filter) => filter !== "Membros não arquivados").join(" · "));
  const value = (row: MemberReportDocument["rows"][number], key: MemberReportDocument["columns"][number]["key"]) => {
    const text = row.values[key] || "Não informado";
    return ["full_name", "father_name", "mother_name", "spouse_name"].includes(key) ? formatPersonName(text) : text;
  };
  if (!count) {
    header();
    cursor += 14;
    paragraph(data.kind === "roles" ? "Nenhuma pessoa encontrada para estes filtros." : `Nenhum ${noun} encontrado para este relatório.`, 10);
  }
  function tableRow(values: string[], index: number, section?: string, total = false, keepTotal = false) {
    const font = total ? bold : regular;
    const cells = values.map((text, i) => wrap(text, font, 9, widths[i] - 14));
    const fullHeight = Math.max(34, Math.max(...cells.map((lines) => lines.length)) * 12 + 18);
    const space = Math.min(fullHeight, 160) + (keepTotal ? 34 : 0);
    if (index === 0) header(space, section);
    if (cursor + space > bottom) { newPage(); header(space, section); }
    while (cells.some((lines) => lines.length)) {
      if (cursor + 34 > bottom) { newPage(); header(34, section); }
      const capacity = Math.max(1, Math.floor((bottom - cursor - 18) / 12));
      const portions = cells.map((lines) => lines.splice(0, capacity));
      const h = Math.max(34, Math.max(...portions.map((lines) => lines.length)) * 12 + 18);
      page.drawRectangle({ x: PAGE_MARGIN, y: height - cursor - h, width: contentWidth, height: h, color: index % 2 === 0 ? PDF_COLORS.paper : PDF_COLORS.white, opacity: assets.logo ? .3 : 1 });
      let x = PAGE_MARGIN;
      portions.forEach((lines, i) => { lines.forEach((line, n) => draw(line, cellX(line, x, i, font, 9), cursor + 9 + n * 12, 9, font)); x += widths[i]; });
      cursor += h;
      page.drawLine({ start: { x: PAGE_MARGIN, y: height - cursor }, end: { x: width - PAGE_MARGIN, y: height - cursor }, thickness: .5, color: PDF_COLORS.border });
      if (cells.some((lines) => lines.length)) { newPage(); header(34, section); }
    }
  }
  if (data.kind === "roles") {
    const percent = new Intl.NumberFormat("pt-BR", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });
    for (const section of data.sections) {
      section.rows.forEach((row, index) => tableRow(
        [String(row.order ?? ""), row.role, String(row.quantity), percent.format(row.percentage)],
        index, section.title, row.order === null, index === section.rows.length - 2,
      ));
      cursor += 20;
    }
  } else {
    data.rows.forEach((row, index) => tableRow(data.columns.map(column => value(row, column.key)), index));
  }
  return finishChurchPdf(document, regular, data.issuedAt, title);
}
